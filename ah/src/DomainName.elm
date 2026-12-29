module DomainName exposing
    ( DomainName, fromString, Problem(..), problemToString
    , toString, toAscii, labels, extension, withoutWww, isAscii
    )

{-| Read the domain name that somebody typed into a form. People paste whole addresses, write in Arabic or Chinese, leave
the extension out, or type an email address. This module takes the name out, checks it against the rules for domain names and
says what is wrong with it.


# Reading

@docs DomainName, fromString, Problem, problemToString


# Using

@docs toString, toAscii, labels, extension, withoutWww, isAscii

-}

import Dict exposing (Dict)


{-| A name that follows the rules. It can only come from [`fromString`](#fromString), so a function that takes a
`DomainName` needs no checks of its own.
-}
type DomainName
    = DomainName (List Label)


type alias Label =
    { unicode : String
    , ascii : String
    }


{-| Read a name as people type it.

    Result.map toString (fromString "https://www.Example.com/contact?x=1")
    --> Ok "www.example.com"

    Result.map toAscii (fromString "مثال.السعودية")
    --> Ok "xn--mgbh0fb.xn--mgberp4a5d4ar"

    fromString "example"
    --> Err NoExtension

    fromString "sara@example.com"
    --> Err Email

The scheme, the path, the port, a dot at the end and signs that nobody sees go. Capitals become small letters.

It follows IDNA 2008, the standard for names in all scripts, with its rules for names that are written from right to left.
Emoji are refused, because that standard left them out. It asks no server and has no list of extensions, so it can not say
whether a name is taken or its extension exists.

-}
fromString : String -> Result Problem DomainName
fromString typed =
    typed
        |> String.filter (\char -> not (isInvisible (Char.toCode char)))
        |> String.trim
        |> String.replace "\\" "/"
        |> toHost
        |> Result.andThen toDomainName


{-| What is wrong with a name. The strings are the part of the name that has the fault.

  - `Empty`: nothing was typed
  - `Email`: this is an email address
  - `IpAddress`: this is the number of a server
  - `NoExtension`: only one word, such as `example`
  - `NumericExtension`: the last part is a number, such as `example.123`
  - `EmptyLabel`: two dots in a row, or a dot at the beginning
  - `NotAllowed`: this character can not stand in a domain name
  - `HyphenAtEdge`: a part begins or ends with a hyphen
  - `ReservedHyphens`: hyphens in the third and fourth place, which the standard keeps for itself
  - `StartsWithMark`: a part begins with a mark that belongs on a letter
  - `MixedDirections`: letters from right to left and from left to right in one part, or an order of digits and letters
    that would jump about on the screen
  - `MixedDigits`: two kinds of digits in one part
  - `BadAscii`: it begins with `xn--`, but no name is written that way
  - `LabelTooLong`: a part has more than 63 characters in its ASCII form
  - `TooLong`: the whole name has more than 253

-}
type Problem
    = Empty
    | Email
    | IpAddress
    | NoExtension
    | NumericExtension String
    | EmptyLabel
    | NotAllowed Char
    | HyphenAtEdge String
    | ReservedHyphens String
    | StartsWithMark String
    | MixedDirections String
    | MixedDigits String
    | BadAscii String
    | LabelTooLong String
    | TooLong


{-| A sentence in English for each problem. For another language, or other words, write a `case` of your own.

    problemToString (NotAllowed '_')
    --> "“_” can not stand in a domain name."

-}
problemToString : Problem -> String
problemToString problem =
    case problem of
        Empty ->
            "Type a domain name, such as example.com."

        Email ->
            "This is an email address. Type only the part after the @."

        IpAddress ->
            "This is an IP address, not a domain name."

        NoExtension ->
            "The extension is missing, such as .com."

        NumericExtension label ->
            "No domain name ends with “" ++ label ++ "”."

        EmptyLabel ->
            "There is a dot too many."

        NotAllowed ' ' ->
            "A domain name has no spaces."

        NotAllowed char ->
            "“" ++ String.fromChar char ++ "” can not stand in a domain name."

        HyphenAtEdge label ->
            "“" ++ label ++ "” may not begin or end with a hyphen."

        ReservedHyphens label ->
            "“" ++ label ++ "” may not have hyphens in the third and fourth place."

        StartsWithMark label ->
            "“" ++ label ++ "” begins with a mark that belongs on a letter."

        MixedDirections label ->
            "“" ++ label ++ "” mixes writing from right to left with writing from left to right."

        MixedDigits label ->
            "“" ++ label ++ "” mixes two kinds of digits."

        BadAscii label ->
            "“" ++ label ++ "” is not the ASCII form of a name."

        LabelTooLong label ->
            "“" ++ label ++ "” is too long. 63 characters are the most."

        TooLong ->
            "This name is too long. 253 characters are the most."


{-| The name as people read it.

    Result.map toString (fromString "xn--mgbh0fb.xn--mgberp4a5d4ar")
    --> Ok "مثال.السعودية"

-}
toString : DomainName -> String
toString (DomainName parts) =
    String.join "." (List.map .unicode parts)


{-| The name as computers write it, for DNS, for an API or for a link. Letters outside ASCII become Punycode.

    Result.map toAscii (fromString "Bücher.example")
    --> Ok "xn--bcher-kva.example"

-}
toAscii : DomainName -> String
toAscii (DomainName parts) =
    String.join "." (List.map .ascii parts)


{-| The parts between the dots, as people read them.

    Result.map labels (fromString "shop.example.com")
    --> Ok [ "shop", "example", "com" ]

-}
labels : DomainName -> List String
labels (DomainName parts) =
    List.map .unicode parts


{-| The last part, without its dot. For `example.co.uk` this is `uk`: which extensions have two parts is known only to the
[Public Suffix List](https://publicsuffix.org/), and that changes every week.

    Result.map extension (fromString "example.com")
    --> Ok "com"

-}
extension : DomainName -> String
extension (DomainName parts) =
    List.foldl (\label _ -> label.unicode) "" parts


{-| The name without a `www` in front, as a domain is registered.

    Result.map (withoutWww >> toString) (fromString "www.example.com")
    --> Ok "example.com"

The name `www.com` stays as it is.

-}
withoutWww : DomainName -> DomainName
withoutWww (DomainName parts) =
    case parts of
        first :: ((_ :: _ :: _) as rest) ->
            if first.ascii == "www" then
                DomainName rest

            else
                DomainName parts

        _ ->
            DomainName parts


{-| Is the name written in plain letters, digits and hyphens? If it is not, show [`toAscii`](#toAscii) next to it where a
mistake would cost something: `а` of Cyrillic looks like `a`.

    Result.map isAscii (fromString "example.com")
    --> Ok True

-}
isAscii : DomainName -> Bool
isAscii (DomainName parts) =
    List.all (\label -> label.unicode == label.ascii) parts



-- FROM AN ADDRESS TO A NAME


toHost : String -> Result Problem String
toHost address =
    let
        ( hasScheme, afterScheme ) =
            case String.indexes "//" address of
                at :: _ ->
                    if at == 0 || isScheme (String.left at address) then
                        ( True, String.dropLeft (at + 2) address )

                    else
                        ( False, address )

                [] ->
                    ( False, address )

        authority =
            before "#" (before "?" (before "/" afterScheme))

        host =
            if hasScheme then
                afterLast "@" authority

            else
                authority
    in
    if String.contains "@" host then
        Err Email

    else if String.startsWith "[" host || List.length (String.indexes ":" host) > 1 then
        Err IpAddress

    else
        case before ":" host of
            "" ->
                Err Empty

            name ->
                Ok name


{-| Such as `https:`. The address of another website can also stand behind a question mark.
-}
isScheme : String -> Bool
isScheme string =
    String.endsWith ":" string && String.all Char.isAlphaNum (String.dropRight 1 string)


before : String -> String -> String
before separator string =
    case String.indexes separator string of
        at :: _ ->
            String.left at string

        [] ->
            string


afterLast : String -> String -> String
afterLast separator string =
    case List.reverse (String.indexes separator string) of
        at :: _ ->
            String.dropLeft (at + String.length separator) string

        [] ->
            string


toDomainName : String -> Result Problem DomainName
toDomainName host =
    let
        parts =
            String.toList host
                |> List.map (Char.toCode >> toDot >> Char.fromCode)
                |> String.fromList
                |> dropLastDot
                |> String.split "."
    in
    if List.length parts == 4 && List.all isNumber parts then
        Err IpAddress

    else if List.member "" parts then
        Err EmptyLabel

    else
        combine (List.map toLabel parts)
            |> Result.andThen checkName


{-| Asian keyboards have dots of their own.
-}
toDot : Int -> Int
toDot code =
    if code == 0x3002 || code == 0xFF0E || code == 0xFF61 then
        0x2E

    else
        code


dropLastDot : String -> String
dropLastDot string =
    if String.endsWith "." string && string /= "." then
        String.dropRight 1 string

    else
        string


isNumber : String -> Bool
isNumber string =
    string /= "" && String.all Char.isDigit string


{-| Browsers read a name that ends this way as the number of a server.
-}
isHexNumber : String -> Bool
isHexNumber string =
    String.startsWith "0x" string && String.all Char.isHexDigit (String.dropLeft 2 string)


combine : List (Result x a) -> Result x (List a)
combine =
    List.foldr (Result.map2 (::)) (Ok [])


checkName : List ( Label, List Int ) -> Result Problem DomainName
checkName parts =
    let
        names =
            List.map Tuple.first parts

        last =
            List.foldl (\label _ -> label.unicode) "" names
    in
    case names of
        [ _ ] ->
            Err NoExtension

        _ ->
            if isNumber last || isHexNumber last then
                Err (NumericExtension last)

            else if List.sum (List.map (\label -> String.length label.ascii + 1) names) > 254 then
                Err TooLong

            else if List.any (\( _, codes ) -> List.any isRightToLeft codes) parts then
                combine (List.map checkDirection parts)
                    |> Result.map DomainName

            else
                Ok (DomainName names)



-- ONE LABEL


toLabel : String -> Result Problem ( Label, List Int )
toLabel typed =
    let
        codes =
            prepare (List.map Char.toCode (String.toList typed))

        name =
            fromCodes codes
    in
    if String.startsWith "xn--" name then
        case decode (List.drop 4 codes) of
            Just decoded ->
                if prepare decoded /= decoded || List.all isBasic decoded || encode decoded /= List.drop 4 codes then
                    Err (BadAscii name)

                else
                    Result.mapError (\_ -> BadAscii name) (checkLabel decoded)

            Nothing ->
                Err (BadAscii name)

    else
        checkLabel codes


checkLabel : List Int -> Result Problem ( Label, List Int )
checkLabel codes =
    let
        name =
            fromCodes codes
    in
    case List.filter (\code -> not (isAllowed codes code)) (List.take 64 codes) of
        code :: _ ->
            Err (NotAllowed (Char.fromCode code))

        [] ->
            if List.length codes > 63 then
                Err (LabelTooLong name)

            else if String.startsWith "-" name || String.endsWith "-" name then
                Err (HyphenAtEdge name)

            else if String.slice 2 4 name == "--" then
                Err (ReservedHyphens name)

            else if List.any isMark (List.take 1 codes) then
                Err (StartsWithMark name)

            else if List.all isBasic codes then
                Ok ( { unicode = name, ascii = name }, codes )

            else
                let
                    ascii =
                        "xn--" ++ fromCodes (encode codes)
                in
                if String.length ascii > 63 then
                    Err (LabelTooLong name)

                else
                    Ok ( { unicode = name, ascii = ascii }, codes )


fromCodes : List Int -> String
fromCodes codes =
    String.fromList (List.map Char.fromCode codes)


{-| Small letters, one spelling of each letter, and each mark joined to its letter.
-}
prepare : List Int -> List Int
prepare codes =
    compose (List.concatMap toSmall codes)


toSmall : Int -> List Int
toSmall code =
    if code < 0x80 then
        [ Char.toCode (Char.toLower (Char.fromCode code)) ]

    else if code >= 0xFF01 && code <= 0xFF5E then
        toSmall (code - 0xFF01 + 0x21)

    else if code == 0x0130 then
        -- The Turkish İ is an i with a dot of its own.
        [ 0x69, 0x0307 ]

    else if code >= 0x13A0 && code <= 0x13F5 then
        -- Cherokee names are written in capitals.
        [ code ]

    else
        let
            small =
                Char.toCode (Char.toLower (Char.fromCode code))
        in
        Maybe.withDefault [ small ] (Dict.get small spellings)


isBasic : Int -> Bool
isBasic code =
    code < 0x80


isAllowed : List Int -> Int -> Bool
isAllowed label code =
    if code < 0x80 then
        code == 0x2D || Char.isDigit (Char.fromCode code) || Char.isLower (Char.fromCode code)

    else if code == 0xB7 then
        -- The dot of Catalan stands between two l.
        let
            count string =
                List.length (String.indexes string (fromCodes label))
        in
        count "·" == count "l·" && count "·" == count "·l"

    else if code == 0x30FB then
        List.any isJapanese label

    else if code == 0x0375 || code == 0x05F3 || code == 0x05F4 then
        -- Signs of Greek and Hebrew numbers.
        False

    else
        inRanges code allowed


isJapanese : Int -> Bool
isJapanese code =
    (code >= 0x3041 && code <= 0x3096)
        || (code >= 0x30A1 && code <= 0x30FA)
        || (code >= 0x3400 && code <= 0x9FFF)
        || (code == 0x3005)
        || (code == 0x3007)


{-| Marks of direction and other signs that nobody sees. They come along when a name is copied from a chat.
-}
isInvisible : Int -> Bool
isInvisible code =
    (code == 0xAD)
        || (code == 0x061C)
        || (code == 0x200B)
        || (code == 0x200E)
        || (code == 0x200F)
        || (code >= 0x202A && code <= 0x202E)
        || (code >= 0x2060 && code <= 0x2069)
        || (code == 0xFEFF)



-- DIRECTION, RFC 5893


checkDirection : ( Label, List Int ) -> Result Problem Label
checkDirection ( label, codes ) =
    let
        any test =
            List.any test codes

        first test =
            List.all test (List.take 1 codes)

        last test =
            List.all test (List.take 1 (dropMarks (List.reverse codes)))

        isLetter code =
            not (isRightToLeft code || isDigit code || code == 0x2D)
    in
    if any isRightToLeft then
        if any isArabicDigit && any isOtherDigit then
            Err (MixedDigits label.unicode)

        else if any (\code -> isLetter code && not (isMark code)) || first isDigit then
            Err (MixedDirections label.unicode)

        else
            Ok label

    else if first isLetter && last (\code -> isLetter code || isDigit code) then
        Ok label

    else
        Err (MixedDirections label.unicode)


dropMarks : List Int -> List Int
dropMarks codes =
    case codes of
        code :: rest ->
            if isMark code then
                dropMarks rest

            else
                codes

        [] ->
            []


{-| Letters from right to left, and the digits that belong to them.
-}
isRightToLeft : Int -> Bool
isRightToLeft code =
    ((code >= 0x0590 && code <= 0x08FF)
        || (code >= 0x00010800 && code <= 0x00010FFF)
        || (code >= 0x0001E800 && code <= 0x0001EFFF)
    )
        && not (code >= 0x06F0 && code <= 0x06F9)
        && not (isMark code)


isDigit : Int -> Bool
isDigit code =
    isArabicDigit code || isOtherDigit code


isArabicDigit : Int -> Bool
isArabicDigit code =
    (code >= 0x0660 && code <= 0x0669) || (code >= 0x00010D30 && code <= 0x00010D39)


isOtherDigit : Int -> Bool
isOtherDigit code =
    (code >= 0x30 && code <= 0x39) || (code >= 0x06F0 && code <= 0x06F9)



-- PUNYCODE, RFC 3492


encode : List Int -> List Int
encode codes =
    let
        basic =
            List.filter isBasic codes

        prefix =
            if basic == [] then
                []

            else
                basic ++ [ 0x2D ]

        higher =
            List.sort (unique (List.filter (\code -> not (isBasic code)) codes))
    in
    encodeHigher codes higher { from = 0x80, delta = 0, bias = 72, handled = List.length basic, first = True } []
        |> List.reverse
        |> (++) prefix


type alias Encoder =
    { from : Int
    , delta : Int
    , bias : Int
    , handled : Int
    , first : Bool
    }


encodeHigher : List Int -> List Int -> Encoder -> List Int -> List Int
encodeHigher codes higher state done =
    case higher of
        [] ->
            done

        next :: rest ->
            let
                start =
                    { state | delta = state.delta + (next - state.from) * (state.handled + 1), from = next }

                ( end, written ) =
                    List.foldl (encodeOne next) ( start, done ) codes
            in
            encodeHigher codes rest { end | delta = end.delta + 1, from = next + 1 } written


encodeOne : Int -> Int -> ( Encoder, List Int ) -> ( Encoder, List Int )
encodeOne next code ( state, done ) =
    if code < next then
        ( { state | delta = state.delta + 1 }, done )

    else if code == next then
        ( { state
            | delta = 0
            , bias = adapt state.delta (state.handled + 1) state.first
            , handled = state.handled + 1
            , first = False
          }
        , encodeNumber state.bias 36 state.delta done
        )

    else
        ( state, done )


encodeNumber : Int -> Int -> Int -> List Int -> List Int
encodeNumber bias k number done =
    let
        t =
            clamp 1 26 (k - bias)
    in
    if number < t then
        toBasic number :: done

    else
        encodeNumber bias (k + 36) ((number - t) // (36 - t)) (toBasic (t + modBy (36 - t) (number - t)) :: done)


toBasic : Int -> Int
toBasic digit =
    if digit < 26 then
        digit + 0x61

    else
        digit - 26 + 0x30


adapt : Int -> Int -> Bool -> Int
adapt delta count first =
    let
        scaled =
            if first then
                delta // 700

            else
                delta // 2
    in
    adaptHelp (scaled + scaled // count) 0


adaptHelp : Int -> Int -> Int
adaptHelp delta k =
    if delta > 455 then
        adaptHelp (delta // 35) (k + 36)

    else
        k + (36 * delta) // (delta + 38)


decode : List Int -> Maybe (List Int)
decode codes =
    let
        ( basic, rest ) =
            case List.reverse (String.indexes "-" (fromCodes codes)) of
                at :: _ ->
                    ( List.take at codes, List.drop (at + 1) codes )

                [] ->
                    ( [], codes )
    in
    -- A label has 63 characters, so a longer one is wrong anyway.
    if List.length codes > 59 then
        Nothing

    else
        decodeHigher rest 0x80 0 72 True basic


decodeHigher : List Int -> Int -> Int -> Int -> Bool -> List Int -> Maybe (List Int)
decodeHigher rest from at bias first done =
    if rest == [] then
        Just done

    else
        case decodeNumber rest bias 36 1 at of
            Nothing ->
                Nothing

            Just ( number, later ) ->
                let
                    count =
                        List.length done + 1

                    code =
                        from + number // count

                    place =
                        modBy count number
                in
                if code > 0x0010FFFF || (code >= 0xD800 && code <= 0xDFFF) then
                    Nothing

                else
                    decodeHigher later
                        code
                        (place + 1)
                        (adapt (number - at) count first)
                        False
                        (List.take place done ++ code :: List.drop place done)


decodeNumber : List Int -> Int -> Int -> Int -> Int -> Maybe ( Int, List Int )
decodeNumber codes bias k weight sum =
    case codes of
        [] ->
            Nothing

        code :: rest ->
            let
                digit =
                    if code >= 0x61 then
                        code - 0x61

                    else
                        code - 0x30 + 26

                t =
                    clamp 1 26 (k - bias)

                total =
                    sum + digit * weight
            in
            if code == 0x2D || total > 0x7FFFFFFF then
                Nothing

            else if digit < t then
                Just ( total, rest )

            else if weight > 0x03FFFFFF then
                Nothing

            else
                decodeNumber rest bias (k + 36) (weight * (36 - t)) total


unique : List Int -> List Int
unique =
    List.foldl
        (\code found ->
            if List.member code found then
                found

            else
                code :: found
        )
        []



-- MARKS AND THEIR LETTERS, UNICODE NORMALIZATION FORM C


compose : List Int -> List Int
compose codes =
    if List.any isMark codes then
        List.concatMap split codes
            |> List.foldl arrange []
            |> List.foldr join { done = [], starter = Nothing, marks = [], class = 0 }
            |> finish
            |> List.reverse

    else
        codes


split : Int -> List Int
split code =
    case Dict.get code partsOf of
        Just ( letter, mark ) ->
            split letter ++ [ mark ]

        Nothing ->
            [ code ]


{-| Marks in the order of their classes. The list is the wrong way round.
-}
arrange : Int -> List Int -> List Int
arrange code done =
    case done of
        last :: rest ->
            if classOf code > 0 && classOf last > classOf code then
                last :: arrange code rest

            else
                code :: done

        [] ->
            [ code ]


type alias Joining =
    { done : List Int
    , starter : Maybe Int
    , marks : List Int
    , class : Int
    }


join : Int -> Joining -> Joining
join code state =
    let
        class =
            classOf code

        whole =
            if state.marks == [] || state.class < class then
                Maybe.andThen (\starter -> Dict.get ( starter, code ) wholeOf) state.starter

            else
                Nothing
    in
    case whole of
        Just joined ->
            { state | starter = Just joined }

        Nothing ->
            if class == 0 then
                { done = finish state, starter = Just code, marks = [], class = 0 }

            else
                { state | marks = code :: state.marks, class = class }


finish : Joining -> List Int
finish state =
    case state.starter of
        Just starter ->
            state.marks ++ starter :: state.done

        Nothing ->
            state.marks ++ state.done


isMark : Int -> Bool
isMark code =
    code >= 0x0300 && inRanges code markRanges


classOf : Int -> Int
classOf code =
    if code < 0x0300 then
        0

    else
        classHelp code marks


classHelp : Int -> List ( ( Int, Int ), Int ) -> Int
classHelp code ranges =
    case ranges of
        ( ( from, to ), class ) :: rest ->
            if code < from then
                0

            else if code <= to then
                class

            else
                classHelp code rest

        [] ->
            0


inRanges : Int -> List ( Int, Int ) -> Bool
inRanges code ranges =
    case ranges of
        ( from, to ) :: rest ->
            code >= from && (code <= to || inRanges code rest)

        [] ->
            False



-- TABLES
--
-- They were made from IANA's table of the characters that IDNA 2008 allows and from the Unicode Character Database. The
-- numbers have base 36.


numbers : String -> List Int
numbers table =
    List.map (String.foldl (\char sum -> sum * 36 + digitOf char) 0) (String.words table)


digitOf : Char -> Int
digitOf char =
    if Char.isDigit char then
        Char.toCode char - 0x30

    else
        Char.toCode char - 0x61 + 10


{-| Letters and digits outside ASCII. For each range there is the distance from the end of the one before, and its length.
Capitals lie inside the ranges, because they are gone by then.
-}
allowed : List ( Int, Int )
allowed =
    let
        read end rest done =
            case rest of
                gap :: length :: later ->
                    read (end + gap + length) later (( end + gap, end + gap + length ) :: done)

                _ ->
                    List.reverse done
    in
    read 0 (numbers allowedTable) []


{-| Marks with their combining classes: distance, length, class.
-}
marks : List ( ( Int, Int ), Int )
marks =
    let
        read end rest done =
            case rest of
                gap :: length :: class :: later ->
                    read (end + gap + length) later (( ( end + gap, end + gap + length ), class ) :: done)

                _ ->
                    List.reverse done
    in
    read 0 (numbers marksTable) []


markRanges : List ( Int, Int )
markRanges =
    List.map Tuple.first marks


{-| Each line has a mark, then pairs: a letter, and the letter with that mark.
-}
joinedLetters : List ( ( Int, Int ), Int )
joinedLetters =
    let
        read mark rest done =
            case rest of
                letter :: joined :: later ->
                    read mark later (( ( letter, mark ), joined ) :: done)

                _ ->
                    done

        line string =
            case numbers string of
                mark :: rest ->
                    read mark rest []

                [] ->
                    []
    in
    List.concatMap line (String.lines (String.trim joinedTable))


wholeOf : Dict ( Int, Int ) Int
wholeOf =
    Dict.fromList joinedLetters


partsOf : Dict Int ( Int, Int )
partsOf =
    Dict.fromList (List.map (\( parts, joined ) -> ( joined, parts )) joinedLetters)


{-| Letters that a keyboard gives as one sign and the standard writes as two or as another one, such as the Thai `ำ`, the Hindi
`ड़` or the narrow `ｱ`.
-}
spellings : Dict Int (List Int)
spellings =
    let
        entry line =
            case numbers line of
                code :: codes ->
                    Just ( code, codes )

                [] ->
                    Nothing
    in
    Dict.fromList (List.filterMap entry (String.split "," spellingsTable))


allowedTable : String
allowedTable =
    """
53 0 14 n 2 1l 4 9 4 6 3 1f 2 1v b y 5 56 a 8 5 b r 0 2 0 i 1r 3 0 4 8 2 z 2 2 4 2 j 0 s y 9 o 4 0 5 3t 2 4 4 4k 16
0 7 12 2 0 9 18 2 0 2 1 2 1 2 0 9 q 5 5 18 v 2 9 m 9 5 1 2 3 5 2i 2 0 g 1 8 h h 1m 3 2s f 1h 8 0 3 19 j r 5 a 1i k 2
7 1v 2f 9 3 3 9 2 i 2 7 3 1 3 l 2 6 2 0 4 3 3 8 3 1 3 3 9 0 9 3 3 b b 0 2 0 3 2 2 5 5 1 3 l 2 6 2 0 3 0 3 1 3 0 2 4
5 1 3 2 4 0 b 0 a f c 2 2 8 2 2 2 l 2 6 2 1 2 4 3 9 2 2 2 2 3 0 g 3 3 9 a 6 2 2 2 7 3 1 3 l 2 6 2 1 2 4 3 8 3 1 3 2
9 1 8 4 3 9 2 0 h 1 2 5 4 2 2 3 4 1 2 0 2 1 4 1 4 2 4 b 5 4 4 2 2 3 3 0 7 0 f 9 h c 2 2 2 m 2 f 4 7 2 2 2 3 8 1 2 2
6 3 3 9 h 3 2 7 2 2 2 m 2 9 2 4 3 8 2 2 2 3 8 1 8 0 2 3 3 9 2 1 e 3 2 7 2 2 2 1e 2 2 2 4 6 3 8 4 3 9 b 5 3 1 2 h 4 n
2 8 2 0 3 6 4 0 5 5 2 0 2 7 7 9 3 1 e 1d 2 6 6 e 2 9 14 1 2 0 2 4 2 n 2 0 2 b 2 9 3 4 2 0 2 5 3 9 5 1 x 0 b 0 d 1 7
9 c 0 2 0 2 0 5 4 2 3 2 3 2 3 2 3 2 3 2 b 2 2 5 1 2 0 6 6 2 2 2 c 2 3 2 3 2 3 2 3 2 3 2 b 2 2 a 0 1m 21 7 25 1f 16 3
2 75 20 2 3 3 6 2 0 2 3 3 14 2 3 3 w 2 3 3 6 2 0 2 3 3 e 2 1k 2 3 3 1u 3 2 x f h 2d c h7 3 g 2 p 6 22 7 7 8 c 2 6 c
k c j d c 2 2 2 1 d 1f 3 t 4 0 5 1 3 9 13 9 7 2g 8 16 6 1x b u 2 b 5 b b 13 3 4 c 17 5 p 7 9 13 r 5 1q 2 s 3 a 7 9 e
0 9 d 1v 23 5 9 i 8 d 37 d 1j 9 9 4 1c 2b 2 2 12 6 17 4 0 c 0 j 0 t c 2 x 12 1l 2 4e 3 3d b 11 b 7 9 g 2 0 2 0 2 0 2
0 2 0 2 0 1g 1 5 0 g 0 a 2 4 1 9 2 2 3 f 0 9k 0 1i 0 23w 1a 3 q 6 2r 8 7 d 11 2 0 6 0 3 1j o n a 6 2 6 2 6 2 6 2 6 2
6 2 6 2 6 2 v 1c 0 d2 2 z 3 f 0 5 2d 3 1 3 1 3 2l 7 16 35 q 1i f e9 52t 23 g6n h wc 1w 19 3 7g 4 r m 1a 5 9 2 s 3 1z
b 1 12 8 4 24 2 n 4 1f 4 0 1g 0 3 19 p 1f d 1x b 9 7 n 4 0 2 1c 3 z 19 1s f a 7 u 2 1i a d 3 9 7 m 4 20 p 2 3 f 3 4
b 5 3 5 3 5 a 6 2 6 2 16 6 7 2h 16 2 1 3 9 7 8mb 6sr 1 2 0 2 1 b 0 2 0 2 1 3 2 6t 0 le f 1w 0 b1 b 2 p 2 i 2 1 2 e 3
d z 3e 77 0 3n s 4 1c g 0 w v e j 2 7 7 16 6 t 3 z 5 7 2h 39 3 9 1b z 5 13 9 1f 4d 8m a l b 7 49 5 3 0 2 17 2 1 4 0
3 m b m a u 1u i 2 1 b l b p 1z 1j 7 1 1t 3 2 1 6 7 2 2 2 s 3 2 5 0 x s 4 s 10 7 2 t q 1h b l b i e h 33 20 3c 1e e
13 9 9 cn s b 0 9 w 40 m a 1y w 9 g 1n m o 8 9 7 1g 2 9 5 2 a z 3 0 a 1w 5 3 4 a 2 0 10 h 2 10 7 0 1u 6 2 0 2 3 2 e
2 9 8 1m 6 9 7 3 2 7 3 1 3 l 2 6 2 1 2 4 2 9 3 1 3 2 3 0 7 0 6 6 3 6 4 4 3w 22 6 9 5 1 x 1x 2 0 9 9 4n 1h 3 8 o 5 z
1s 4 0 c 9 13 1k 8 9 1j q 3 e 5 9 5j 1m 3q 15 m 0 4h 7 3 19 3 7 2 1 s 1q 9 0 9 21 4 0 z 1k 7c 8 2 18 2 8 g 9 p t 3 l
2 d 22 6 2 1 2 17 4 0 2 1 2 8 9 9 7 5 2 1 2 10 2 1 2 5 8 9 8n m 7e pl 6f 5f 24d tq 34i g6 6nu fs 8 u 2 9 2v t 3 4 c
1i a 3 d 9 a k 6 i k1 v 3l 22 5 1k 8 g 1t 1 2 0 t 4qf 9 ky 7bi 7y 1e 2 i 3 9 az 1s5 2y 6 c 4 8 8 9 4 1 5sy 1i 5 1d 9
0 f 0 n 4 2 e 11t 6 2 g 3 6 2 1 2 4 5y 18 4 d 3 9 5 0 aa 1l zr 5g c 6 24 15 5 9 4h3 wye 16 378 c 65 3 4g1 f 5rk
"""


marksTable : String
marksTable =
    """
lc k 6e 1 0 6g 1 3 64 1 0 6g 1 0 60 1 4 64 1 1 5m 1 3 64 1 1 5m 1 a 64 1 4 1 1 3 64 1 9 6e 1 2 64 1 2 6e 1 1 64 2 2
6e 1 3 64 1 0 6e 1 0 6g 1 1 64 1 0 6e 1 0 6h 1 1 6i 1 0 6h 1 1 6i 1 0 6h 1 c 6e 7o 4 6e 7e 0 64 1 3 6e 1 0 64 1 2 6e
1 0 66 1 0 64 1 5 6e 1 5 64 1 1 6e 1 0 64 1 1 6e 1 0 66 1 0 6c 1 0 6e 1 0 a 1 0 b 1 0 c 1 0 d 1 0 e 1 0 f 1 0 g 1 0
h 1 0 i 1 1 j 1 0 k 1 0 l 1 0 m 2 0 n 2 0 o 1 0 p 2 0 6e 1 0 64 2 0 i 3w 1 6e 1 0 64 58 0 10 v 0 6e 1 0 64 1 1 6e 1
0 64 1 1 6e 1 2 64 1 0 6e 1 1 64 1 0 6e 1 0 64 1 2 6e 1 0 64 1 0 6e 1 0 64 1 0 6e 1 0 64 1 0 6e 1 0 64 1 1 6e 2k a 0
1n 6 6e 1 0 64 1 0 6e a 0 64 p 3 6e 2 8 6e 2 2 6e 2 4 6e 18 2 64 4l 3 0 1j 1 0 1 0 7 2 e 0 1 0 9 1 1 0 2 0 6e 1 0 64
1 1 6e 1 2 0 b 1 0 u 2 0 1l 0 7 2 e 0 1 0 9 a 0 0 b 1 0 r 0 6e 3 2 0 1l 0 7 2 e 0 1 0 9 4 0 0 v 1 0 4 e 0 1l 0 7 2 e
0 1 0 9 l 1 0 n 9 0 1l 0 7 2 e 0 1 0 9 9 1 0 b 1 0 v 0 0 1o e 0 1 0 9 a 0 0 15 4 0 1m e 0 1 0 9 8 0 2c 1 0 2j c 1 0
u 2 0 1l 0 7 2 e 0 1 0 9 8 1 0 c 1 0 t 3 0 1k 1 9 2 e 0 1 0 9 a 0 0 b 1 0 v 1 0 1z 0 9 5 g 0 j 1 0 1q 0 0 3 3 0 1 1
2v 1 0 9 d 0 0 1 3 2z 1 2 0 2r 0 0 3 3 0 1 1 3a 1 0 9 1 1 0 c 3 3e 1 1 0 23 1 64 s 2 64 2 0 60 5 1 0 1e 0 3l 1 0 3m
2 0 3o 6 3 3m 1 1 0 1 0 3m 2 1 6e 1 0 9 2 1 6e 6 1b 0 a 0 64 2t b 0 1 0 7 1 0 0 1 1 9 1 3 0 o 3 0 5 2 0 2 2 0 3 6 0
4 3 0 e a 0 1 0 64 2 0 0 b 3 0 jk 2 6e qb 1 0 1 0 9 u 1 0 1 0 9 u 1 0 v 1 0 1v r 0 1 0 9 1 0 0 a 0 6e 4o 1 0 z 0 6c
3b o 0 1 0 66 1 0 6e 1 0 64 64 0 6e 1 0 64 1 2 0 1m 9 0 2 0 9 1 j 0 1 7 6e 3 0 64 1d 4 6e 1 5 64 1 1 6e 1 0 64 1v 4
0 1c 0 7 1 e 0 1 0 9 13 0 6e 1 0 64 1 6 6e d 2 0 v 8 0 1 1 9 1 1 0 1l 0 7 1 a 0 1 1 9 1d i 0 1 0 7 49 2 6e 2 0 1 1 4
64 1 1 6e 1 3 64 1 0 6e 1 0 0 1 6 1 5 0 64 7 0 6e 3 0 0 1 1 6e 5j 1 6e 1 0 64 1 6 6e 1 0 64 1 1 6e 1 0 6i 1 0 5y 1 0
64 1 0 5m 1 10 6e 1 0 6g 1 1 6c 1 0 64 2 0 6e 1 0 6h 1 0 64 1 0 6e 1 0 64 2y8 2 6e 3y 0 9 2p v 6e ff 0 62 1 0 6c 1 0
6g 1 0 66 30 1 8 n9x e 6e x 1 6e 29 1 6e 7l 0 0 4 0 9 5 0 0 o 4 0 2h 1 0 1f f 0 1 0 9 1 0 0 r h 6e e 0 0 13 4 0 1 2
64 q b 0 1 0 9 19 3 0 1c 0 7 1 b 0 1 0 9 11 0 0 1w d 0 d 0 0 9 1 0 1a 2 0 1f 0 6e 2 1 6e 1 0 64 3 1 6e 6 1 6e 2 0 6e
16 4 0 6 0 0 1 0 9 6l 9 0 1 0 9 fn5 0 q le 6 6e 1 6 64 1 1 6e r2 0 64 6b 0 64 46 4 6e 1af b 0 1 0 64 1 0 0 1 0 6e 15
0 6e 1 0 1 1 0 64 5 0 9 4m 0 6e 1 0 64 fy 3 6e f3 1 64 1 2 6e 1 0 64 1 0 6e 1 3 64 4w 2 0 1i d 0 1 0 9 1l 0 9 1 2 0
1a 8 0 1 0 9 1 0 7 1y 2 6e 11 b 0 1 1 9 h 1 0 19 0 7 d 2 0 1d c 0 1 0 9 9 0 0 1 0 7 1 1 0 2o 8 0 1 0 9 1 0 7 1 7 0
4h 9 0 1 0 7 1 0 9 m 3 0 1k 1 7 2 e 0 1 0 9 a 0 0 b 1 0 3 e 6e 5d c 0 1 0 9 1 2 0 1 0 7 o 0 6e 2a h 0 1 0 9 1 0 7 6k
f 0 1 0 9 1 0 7 s 1 0 2b e 0 1 0 9 1 0 0 2z a 0 1 0 9 1 0 7 2u d 0 1 0 9 75 c 0 1 0 9 1 0 7 bb e 0 1 0 9 4 0 0 t 9 0
15 0 0 1 0 9 1 4 0 2 3 0 9 0 9 a a 0 1b e 0 1 0 9 ba f 0 1 0 9 2b 10 0 3f g 0 1 0 7 1 0 0 1 1 9 2 0 0 1v c 0 1 0 9
9o 3 0 f0a 4 1 1o 6 6e t5 0 0 2 1t 0 f7v 0 0 1 0 1 5sy 4v 0 11t 16 6e 7a 6 6e c6 3 6e 15t 6 64 32 5 6e 1 0 7
"""


joinedTable : String
joinedTable =
    """
lc 2p 68 2t 6g 2x 6k 32 e1 33 6q 39 6x 3b 60x 3d 643 6a 61z 6i 62p 6s 637 70 d8 77 629 7n 5xx 99 5zl bl 63h c0 63v q9 67k qd 67m qf 67o qh 67q qn 67s qt 67u qx 67w qy 6aa qz 6aq tx uo u0 v1 64g 64i 64h 64j 64w 64y 64x 64z 65c 65e 65d 65f 65s 65u 65t 65v 668 66a 669 66b 66o 66q 66p 66r 674 676 675 677
ld 2p 69 2r 7b 2t 6h 2v dx 2x 6l 2z 5yp 30 8q 31 5z3 32 90 33 6r 34 5zp 36 9h 37 9n 39 6y 3b 60z 3d 71 3e ai 6a 61x 6d e3 6e e5 6f 5xl 6i 62n 6n 5yn 6s 635 6t 5zh 6w e7 70 d4 77 627 7n 5xz 99 5zn a1 60p bl 63f c0 63t q9 q4 qd q5 qf q6 qh q7 qn r0 qt r1 qx r2 qy pc qz q8 tv ur u2 v0 64g 64k 64h 64l 64w 650 64x 651 65c 65g 65d 65h 65s 65w 65t 65x 668 66c 669 66d 66o 66s 66p 66t 674 678 675 679
le 2p 6a 2r 7d 2t 6i 2v 7x 2w 85 2x 6m 2y 8l 33 6s 37 9p 39 6z 3b ad 3d af 3e 61d 61t 625 62h 62v 631 63d
lf 2p 6b 2t 62l 2x 89 32 6p 33 6t 39 a1 3a 60t 3d 649 6a 623 6i 62t 6s 63b 77 62d bl 63l c0 63z
lg 2p 75 2t 7n 2v 5y9 2x 8b 33 99 39 a3 3d fn 6c db 6e df 6t fh 6u ff 70 d2 dn dp fb dd fj fl q9 69d qh 6a9 qt 6ap u0 yr ub z3 5yv 5yx 5zv 5zx
li 2p 77 2t 7p 2v 7z 2x 8d 33 9b 39 a5 fd 5y5 q9 69c qh 6a8 qt 6ao ts y9 tx yf ty xu u0 u1 ub v2 61t 62f
lj 2p fb 2q 5xf 2r 7f 2s 5xn 2t 7r 2u 5y7 2v 81 2w 5yb 31 5z5 32 5z9 33 fj 34 5zr 36 5zt 37 601 38 60b 3b 613 3c 617 3d 61b 3e ak 9n 605 9t 607 603 609
lk 2p 6c 2t 6j 2w 5yf 2x 6n 33 6u 38 61j 39 70 3b 611 3c 619 3d 73 6t 5zj a3 60r qh qy qt qz ts yb tx up ty yl tz yn u0 yt u6 yv ub z5 uf z9 uj zd ul z1 uu uv yh yj yx yz
ll 2p 61v 2t 62j 2x 62x 33 633 39 63r 3d 647 6a 621 6i 62r 6s 639 77 62b bl 63j c0 63x
lm 2p 6d 39 a7 3b 61k 3d 61l
ln 33 9d 39 a9 ub z7
lo 2p cu 2r 7h 2s 7j 2t 7v 2v dj 2w f3 2x cw 2y ds 2z dl 30 8u 32 94 33 cy 36 9l 37 9t 38 9x 39 d0 3e am 70 d6 ia dr
lr 2p e9 2t ed 2x eh 33 el 36 ep 39 et vp vr
lt 2p eb 2t ef 2x ej 33 en 36 er 39 ev
lv q9 64g qd 64w qf 65c qh 65s qn 668 qp 6as qt 66o qx 674
lw q9 64h qd 64x qf 65d qh 65t qn 669 qp 6at qt 66p qx 675
m3 33 bl 39 c0
mb 2p 61t 2q 5xh 2s 5xp 2t 62h 2w 5yd 2x 62z 2z 5yr 30 5yv 31 5z7 32 5zb 33 631 36 5zv 37 603 38 60d 39 63p 3a 60v 3b 615 3d 645 3e 61f bl 63n c0 641
mc 39 60j
md 2p 5xd
me 37 ex 38 ez
mf 2r 6f 2s 5xt 2t fd 2v 83 2w 5yh 2z 8n 30 8s 32 92 36 9j 37 9r 38 9v
mg 2p 79 2t 7t 2x 8f 33 dn 39 ab
ml 2s 5xv 2t 5y1 30 5z1 32 5zf 38 60h 39 60n
mm 2w 5yj
mo 2t 5y3 2x 5yl 39 60l
mp 2q 5xj 2s 5xr 2w 61i 2z 5yt 30 5yz 32 5zd 36 5zz 38 60f 3e 61h
n6 q9 69i qf 69y qh 6ae qt 6au qx 6ba qy 6af qz 6av 64g 64m 64h 64n 65c 65i 65d 65j 65s 65y 65t 65z 66o 66u 66p 66v 674 67a 675 67b
18z 17r 17m
190 17r 17n 18o 17o 18q 17q 1c1 1c2 1ci 1cj 1cl 1c0
191 17r 17p
1to 1t4 1t5 1tc 1td 1tf 1tg
1xa 1xj 1xn
1xz 1xj 1xo
27y 287 28b
28m 287 288
28n 287 28c
2bi 2bq 2bu 2br 2bv
2c7 2aa 2ac 2bq 2bw
2fq 2fa 2fc
2iq 2iu 2iy
2j9 2in 2io 2iu 2iv 2iy 2iz
2ja 2iu 2iw
2m6 2me 2mi 2mf 2mj
2mv 2me 2mk
2q2 2qh 2qi 2qk 2ql
2q7 2qh 2qk
2qn 2qh 2qm
372 36t 36u
5dh 5c5 5c6 5c7 5c8 5c9 5ca 5cb 5cc 5cd 5ce 5ch 5ci 5dm 5dn 5do 5dp 5dq 5ds 5dr 5dt 5du 5dv
9ll 9ja 9lg 9jf 9jg 9jh 9ji 9jj 9jk 9jl 9jm 9jn 9jo 9jp 9jq 9jr 9js 9jt 9ju 9jv 9jw 9jx 9jy 9jz 9k0 9k1 9k2 9k4 9k5 9k6 9k7 9k8 9k9 9kf 9kg 9ki 9kj 9kl 9km 9ko 9kp 9kr 9ks 9lp 9lq 9ly 9o4 9m3 9m4 9m5 9m6 9m7 9m8 9m9 9ma 9mb 9mc 9md 9me 9mf 9mg 9mh 9mi 9mj 9mk 9ml 9mm 9mn 9mo 9mp 9mq 9ms 9mt 9mu 9mv 9mw 9mx 9n3 9n4 9n6 9n7 9n9 9na 9nc 9nd 9nf 9ng 9nz 9o7 9o0 9o8 9o1 9o9 9o2 9oa 9od 9oe
9lm 9kf 9kh 9ki 9kk 9kl 9kn 9ko 9kq 9kr 9kt 9n3 9n5 9n6 9n8 9n9 9nb 9nc 9ne 9nf 9nh
1hve 1huh 1hui 1huj 1huk 1hut 1huz
1hyf 1hyp 1hym 1hyq 1hyn
1ida 1idj 1idn
1idz 1idj 1ido
1ink 1int 1inw
1inu 1int 1inv
1inx 1int 1iny
1iun 1iuw 1iuy 1iux 1iuz
"""


spellingsTable : String
spellingsTable =
    """
51 qk,8j 2x 2y,8w 30 53,95 jg 32,an 37,13b 12d 136,19x 17r 19w,19y 18o 19w,19z 1c7 19w,1a0 18q 19w,1ug 1sl 1to,
1uh 1sm 1to,1ui 1sn 1to,1uj 1ss 1to,1uk 1sx 1to,1ul 1sy 1to,1um 1t7 1to,1un 1tb 1to,1y4 1wh 1x8,1y5 1wi 1x8,
1y7 1wv 1x8,20j 20i 20s,20m 20o 20s,21l 1zq 20s,21m 1zr 20s,21n 1zw 20s,21q 20b 20s,28s 275 27w,28t 276 27w,
2sz 2tp 2sy,2wj 2x9 2wi,2xo 2wb 2vt,2xp 2wb 2w1,30j 30i 33r,30t 30s 33r,30y 30x 33r,313 312 33r,318 317 33r,
31l 30g 33p,31v 31t 31u,31x 31t 31w,31y 33m 328,31z 33m 31t 328,320 33n 328,321 33n 31t 328,329 31t 328,32r 32q 33r,
331 330 33r,336 335 33r,33b 33a 33r,33g 33f 33r,33t 32o 33p,61m 2p ji,61n 601,67l q4,67n q5,67p q6,67r q7,67t r0,
67v r1,67x r2,69q qh,6ab pc,6ar q8,1eg6 9o2,1eg7 9lt,1eg8 9lv,1eg9 9lx,1ega 9lz,1egb 9m1,1egc 9nn,1egd 9np,1ege 9nr,
1egf 9mr,1egg 9oc,1egh 9lu,1egi 9lw,1egj 9ly,1egk 9m0,1egl 9m2,1egm 9m3,1egn 9m5,1ego 9m7,1egp 9m9,1egq 9mb,
1egr 9md,1egs 9mf,1egt 9mh,1egu 9mj,1egv 9ml,1egw 9mn,1egx 9mp,1egy 9ms,1egz 9mu,1eh0 9mw,1eh1 9my,1eh2 9mz,
1eh3 9n0,1eh4 9n1,1eh5 9n2,1eh6 9n3,1eh7 9n6,1eh8 9n9,1eh9 9nc,1eha 9nf,1ehb 9ni,1ehc 9nj,1ehd 9nk,1ehe 9nl,
1ehf 9nm,1ehg 9no,1ehh 9nq,1ehi 9ns,1ehj 9nt,1ehk 9nu,1ehl 9nv,1ehm 9nw,1ehn 9nx,1eho 9nz,1ehp 9o3,1ehq 9ll,
1ehr 9lm
"""
