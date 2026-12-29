module ArabicText exposing
    ( contains, highlight, Part(..), normalize, stripMarks
    , toWesternDigits, toArabicDigits, toPersianDigits, toInt, toFloat
    , plural
    )

{-| Arabic in the forms and lists of an Elm app: a search that finds `أحْمَد` when somebody types `احمد`, numbers typed on
an Arabic keyboard, and the six forms that a noun takes after a number.


# Search

@docs contains, highlight, Part, normalize, stripMarks


# Numbers

@docs toWesternDigits, toArabicDigits, toPersianDigits, toInt, toFloat


# Counting

@docs plural

-}

import Dict exposing (Dict)



-- SEARCH


{-| Is this word in the text, whatever its spelling there? The arguments have the order of `String.contains`.

    contains "احمد" "وصل طلب أحْمَد أمس"
    --> True

    List.filter (contains "منى") [ "مني", "مُنَى", "منير", "سارة" ]
    --> [ "مني", "مُنَى", "منير" ]

It looks for a part of a word, so `مدرسة` is found in `المدرسة`. It knows no grammar: `كتاب` does not find `كتب`. An empty
search is in every text, so a list stays whole until somebody types. Latin letters keep their case.

-}
contains : String -> String -> Bool
contains search text =
    String.contains (normalize search) (String.concat (List.map .folded (toCells text)))


{-| A piece of a text that was searched. See [`highlight`](#highlight).
-}
type Part
    = Found String
    | Plain String


{-| Cut a text into the pieces that match a search and the pieces that do not.

    highlight "احمد" "طلب أحْمَد أمس"
    --> [ Plain "طلب ", Found "أحْمَد", Plain " أمس" ]

The pieces hold the text as it was written, vowel signs included. Put together they give the whole text again, so they can
go straight into the view:

    view : Part -> Html msg
    view part =
        case part of
            Found string ->
                Html.mark [] [ Html.text string ]

            Plain string ->
                Html.text string

-}
highlight : String -> String -> List Part
highlight search text =
    let
        word =
            normalize search

        cells =
            toCells text
    in
    if word == "" then
        toParts (List.map (\cell -> ( False, cell.original )) cells)

    else
        String.concat (List.map .folded cells)
            |> String.indexes word
            |> markCells (String.length word) cells 0 []
            |> toParts


markCells : Int -> List Cell -> Int -> List ( Bool, String ) -> List Int -> List ( Bool, String )
markCells length cells at done hits =
    case cells of
        [] ->
            List.reverse done

        cell :: later ->
            let
                end =
                    at + String.length cell.folded
            in
            case hits of
                hit :: nextHits ->
                    if hit + length <= at then
                        markCells length cells at done nextHits

                    else
                        markCells length later end (( at < end && hit < end, cell.original ) :: done) hits

                [] ->
                    markCells length later end (( False, cell.original ) :: done) []


toParts : List ( Bool, String ) -> List Part
toParts pieces =
    let
        toPart found strings =
            if found then
                Found (String.concat strings)

            else
                Plain (String.concat strings)

        add ( found, string ) parts =
            case parts of
                ( same, strings ) :: rest ->
                    if same == found then
                        ( found, string :: strings ) :: rest

                    else
                        ( found, [ string ] ) :: parts

                [] ->
                    [ ( found, [ string ] ) ]
    in
    List.foldr add [] pieces
        |> List.map (\( found, strings ) -> toPart found strings)


{-| One spelling of a text, for comparing, sorting and grouping. It is not for showing: `فاطمة` comes back as `فاطمه`.

    normalize "مُحَمَّـد  أَحْمَد"
    --> "محمد احمد"

    List.sortBy normalize [ "ياسمين", "أحمد", "باسم", "إبراهيم" ]
    --> [ "إبراهيم", "أحمد", "باسم", "ياسمين" ]

  - `أ إ آ ٱ` become `ا`, `ى ئ` become `ي`, `ؤ` becomes `و`, `ة` becomes `ه`
  - letters of Persian and Urdu keyboards become the Arabic ones
  - joined shapes from old programs and PDF files, `ﻣﺤﻤﺪ`, become letters
  - Arabic and Persian digits become 0-9
  - vowel signs, Quran marks, tatweel and marks of direction go, and several spaces become one

-}
normalize : String -> String
normalize text =
    String.trim (String.concat (List.map .folded (toCells text)))


{-| The text without vowel signs, Quran marks and tatweel. The letters stay as they are, so it can be shown.

    stripMarks "الـعَـرَبِيَّة"
    --> "العربية"

-}
stripMarks : String -> String
stripMarks =
    String.filter (\char -> not (isMark (Char.toCode char)))


{-| A letter as it was written, with the vowel signs that follow it, and as the search sees it.
-}
type alias Cell =
    { original : String
    , folded : String
    }


toCells : String -> List Cell
toCells text =
    let
        close state =
            if state.signs == [] then
                state.cells

            else
                { original = String.fromList (List.reverse state.signs), folded = state.folded } :: state.cells

        step char state =
            let
                folded =
                    fold char
            in
            if folded == "" || (folded == " " && state.afterSpace) then
                { state | signs = char :: state.signs }

            else
                { cells = close state
                , signs = [ char ]
                , folded = folded
                , afterSpace = folded == " "
                }
    in
    -- A text does not begin with a space.
    String.foldl step { cells = [], signs = [], folded = "", afterSpace = True } text
        |> close
        |> List.reverse


fold : Char -> String
fold char =
    let
        code =
            Char.toCode char
    in
    if isSpace code then
        " "

    else if code < 0x0600 then
        if code == 0xAD then
            ""

        else
            String.fromChar char

    else if isMark code || isInvisible code then
        ""

    else if code < 0x0700 then
        foldLetter char

    else if code >= 0xFB50 && code <= 0xFEFC then
        Maybe.withDefault (String.fromChar char) (Dict.get code shapes)

    else
        String.fromChar (toWesternDigit char)


foldLetter : Char -> String
foldLetter char =
    case char of
        'آ' ->
            "ا"

        'أ' ->
            "ا"

        'إ' ->
            "ا"

        'ٱ' ->
            "ا"

        'ى' ->
            "ي"

        'ی' ->
            "ي"

        'ې' ->
            "ي"

        'ئ' ->
            "ي"

        'ؤ' ->
            "و"

        'ک' ->
            "ك"

        'ة' ->
            "ه"

        'ھ' ->
            "ه"

        'ہ' ->
            "ه"

        'ە' ->
            "ه"

        _ ->
            String.fromChar (toWesternDigit char)


isSpace : Int -> Bool
isSpace code =
    (code >= 0x09 && code <= 0x0D)
        || (code == 0x20)
        || (code == 0x85)
        || (code == 0xA0)
        || (code == 0x1680)
        || (code >= 0x2000 && code <= 0x200A)
        || (code == 0x2028)
        || (code == 0x2029)
        || (code == 0x202F)
        || (code == 0x205F)
        || (code == 0x3000)


{-| Marks of direction and other signs that nobody sees.
-}
isInvisible : Int -> Bool
isInvisible code =
    (code == 0x061C)
        || (code >= 0x200B && code <= 0x200F)
        || (code >= 0x202A && code <= 0x202E)
        || (code >= 0x2060 && code <= 0x2069)
        || (code == 0xFEFF)


{-| Vowel signs, Quran marks and tatweel.
-}
isMark : Int -> Bool
isMark code =
    (code >= 0x0610 && code <= 0x08FF)
        && ((code <= 0x061A)
                || (code == 0x0640)
                || (code >= 0x064B && code <= 0x065F)
                || (code == 0x0670)
                || (code >= 0x06D6 && code <= 0x06DC)
                || (code >= 0x06DF && code <= 0x06E4)
                || (code == 0x06E7)
                || (code == 0x06E8)
                || (code >= 0x06EA && code <= 0x06ED)
                || (code >= 0x08CA && code /= 0x08E2)
           )


{-| The joined shapes that old programs and PDF files write instead of letters, as the search sees them. Each row begins at
one code. A `-` stands for a vowel sign, a `_` for a space.
-}
shapes : Dict Int String
shapes =
    let
        row ( first, letters ) =
            List.indexedMap (\index word -> ( first + index, clean word )) (String.words letters)

        clean word =
            if word == "-" then
                ""

            else
                String.replace "_" " " word
    in
    Dict.fromList (List.concatMap row shapeRows)


shapeRows : List ( Int, String )
shapeRows =
    [ ( 0xFB50, "ا ا ٻ ٻ ٻ ٻ پ پ پ پ ڀ ڀ ڀ ڀ ٺ ٺ ٺ ٺ ٿ ٿ ٿ ٿ ٹ ٹ ٹ ٹ ڤ ڤ ڤ ڤ ڦ ڦ ڦ ڦ ڄ ڄ ڄ ڄ ڃ ڃ ڃ ڃ چ چ چ چ ڇ ڇ ڇ ڇ ڍ ڍ ڌ ڌ ڎ ڎ ڈ ڈ ژ ژ ڑ ڑ ك ك ك ك گ گ گ گ ڳ ڳ ڳ ڳ ڱ ڱ ڱ ڱ ں ں ڻ ڻ ڻ ڻ ۀ ۀ ه ه ه ه ه ه ه ه ے ے ۓ ۓ" )
    , ( 0xFBD3, "ڭ ڭ ڭ ڭ ۇ ۇ ۆ ۆ ۈ ۈ ۇٴ ۋ ۋ ۅ ۅ ۉ ۉ ي ي ي ي ي ي يا يا يه يه يو يو يۇ يۇ يۆ يۆ يۈ يۈ يي يي يي يي يي يي ي ي ي ي يج يح يم يي يي بج بح بخ بم بي بي تج تح تخ تم تي تي ثج ثم ثي ثي جح جم حج حم خج خح خم سج سح سخ سم صح صم ضج ضح ضخ ضم طح طم ظم عج عم غج غم فج فح فخ فم في في قح قم قي قي كا كج كح كخ كل كم كي كي لج لح لخ لم لي لي مج مح مخ مم مي مي نج نح نخ نم ني ني هج هم هي هي يج يح يخ يم يي يي ذ ر ي - - - - - - ير يز يم ين يي يي بر بز بم بن بي بي تر تز تم تن تي تي ثر ثز ثم ثن ثي ثي في في قي قي كا كل كم كي كي لم لي لي ما مم نر نز نم نن ني ني ي ير يز يم ين يي يي يج يح يخ يم يه بج بح بخ بم به تج تح تخ تم ته ثم جح جم حج حم خج خم سج سح سخ سم صح صخ صم ضج ضح ضخ ضم طح ظم عج عم غج غم فج فح فخ فم قح قم كج كح كخ كل كم لج لح لخ لم له مج مح مخ مم نج نح نخ نم نه هج هم ه يج يح يخ يم يه يم يه بم به تم ته ثم ثه سم سه شم شه كل كم لم نم نه يم يه - - - طي طي عي عي غي غي سي سي شي شي حي حي جي جي خي خي صي صي ضي ضي شج شح شخ شم شر سر صر ضر طي طي عي عي غي غي سي سي شي شي حي حي جي جي خي خي صي صي ضي ضي شج شح شخ شم شر سر صر ضر شج شح شخ شم سه شه طم سج سح سخ شج شح شخ طم ظم ا ا" )
    , ( 0xFD50, "تجم تحج تحج تحم تخم تمج تمح تمخ جمح جمح حمي حمي سحج سجح سجي سمح سمح سمج سمم سمم صحح صحح صمم شحم شحم شجي شمخ شمخ شمم شمم ضحي ضخم ضخم طمح طمح طمم طمي عجم عمم عمم عمي غمم غمي غمي فخم فخم قمح قمم لحم لحي لحي لجج لجج لخم لخم لمح لمح محج محم محي مجح مجم مخج مخم" )
    , ( 0xFD92, "مجخ همج همم نحم نحي نجم نجم نجي نمي نمي يمم يمم بخي تجي تجي تخي تخي تمي تمي جمي جحي جمي سخي صحي شحي ضحي لجي لمي يحي يجي يمي ممي قمي نحي قمح لحم عمي كمي نجح مخي لجم كمم لجم نجح جحي حجي مجي فمي بحي كمم عجم صمم سخي نجي" )
    , ( 0xFDF0, "صلے قلے الله اكبر محمد صلعم رسول عليه وسلم صلي صلي_الله_عليه_وسلم جل_جلاله ريال" )
    , ( 0xFE70, "- - -" )
    , ( 0xFE74, "-" )
    , ( 0xFE76, "- - - - - - - - - - ء ا ا ا ا و و ا ا ي ي ي ي ا ا ب ب ب ب ه ه ت ت ت ت ث ث ث ث ج ج ج ج ح ح ح ح خ خ خ خ د د ذ ذ ر ر ز ز س س س س ش ش ش ش ص ص ص ص ض ض ض ض ط ط ط ط ظ ظ ظ ظ ع ع ع ع غ غ غ غ ف ف ف ف ق ق ق ق ك ك ك ك ل ل ل ل م م م م ن ن ن ن ه ه ه ه و و ي ي ي ي ي ي لا لا لا لا لا لا لا لا" )
    ]



-- NUMBERS


{-| Arabic and Persian digits as 0-9, with the point and the comma of numbers.

    toWesternDigits "١٬٢٥٠٫٧٥"
    --> "1,250.75"

    toWesternDigits "طلب رقم ۴۵"
    --> "طلب رقم 45"

-}
toWesternDigits : String -> String
toWesternDigits =
    String.map toWesternDigit


toWesternDigit : Char -> Char
toWesternDigit char =
    let
        code =
            Char.toCode char
    in
    if code >= 0x0660 && code <= 0x0669 then
        Char.fromCode (code - 0x0660 + 48)

    else if code >= 0x06F0 && code <= 0x06F9 then
        Char.fromCode (code - 0x06F0 + 48)

    else if code >= 0xFF10 && code <= 0xFF19 then
        Char.fromCode (code - 0xFF10 + 48)

    else if char == '٫' then
        '.'

    else if char == '٬' then
        ','

    else
        char


{-| 0-9 as Arabic digits.

    toArabicDigits "2026"
    --> "٢٠٢٦"

-}
toArabicDigits : String -> String
toArabicDigits =
    String.map (shiftDigit 0x0660)


{-| 0-9 as Persian digits, which Urdu uses too.

    toPersianDigits "2026"
    --> "۲۰۲۶"

-}
toPersianDigits : String -> String
toPersianDigits =
    String.map (shiftDigit 0x06F0)


shiftDigit : Int -> Char -> Char
shiftDigit zero char =
    if Char.isDigit char then
        Char.fromCode (Char.toCode char - 48 + zero)

    else
        char


{-| A whole number that somebody typed on any keyboard. `String.toInt` gives `Nothing` for `"١٢"`.

    toInt "١٢"
    --> Just 12

    toInt " ١٬٢٥٠ "
    --> Just 1250

    toInt "-۴۵"
    --> Just -45

    toInt "12 kg"
    --> Nothing

`٬` may stand between groups of three digits. The Latin comma is refused, because `1,250` is a thousand and more in Cairo
and a little over one in Algiers.

-}
toInt : String -> Maybe Int
toInt text =
    Maybe.andThen String.toInt (cleanNumber text)


{-| A number with a fraction, typed on any keyboard.

    toFloat "٣٫٥"
    --> Just 3.5

    toFloat "١٬٢٥٠٫٧٥"
    --> Just 1250.75

-}
toFloat : String -> Maybe Float
toFloat text =
    -- String.toFloat also reads "1e3".
    if String.any Char.isAlpha text then
        Nothing

    else
        Maybe.andThen String.toFloat (cleanNumber text)


cleanNumber : String -> Maybe String
cleanNumber text =
    let
        visible =
            text
                |> String.filter (\char -> not (isInvisible (Char.toCode char)))
                |> String.trim
                |> String.replace "−" "-"
                |> String.replace "." "٫"

        ( whole, fraction ) =
            case String.split "٫" visible of
                before :: after ->
                    ( before, after )

                [] ->
                    ( visible, [] )
    in
    case String.split "٬" whole of
        first :: ((_ :: _) as groups) ->
            if isFirstGroup first && List.all (\group -> String.length group == 3) groups then
                Just (toWesternDigits (String.join "٫" (String.concat (first :: groups) :: fraction)))

            else
                Nothing

        _ ->
            Just (toWesternDigits visible)


isFirstGroup : String -> Bool
isFirstGroup group =
    let
        digits =
            if String.startsWith "-" group then
                String.length group - 1

            else
                String.length group
    in
    digits >= 1 && digits <= 3



-- COUNTING


{-| The form of a noun after a number. Arabic has six: none, one, two, a few (3 to 10), many (11 to 99) and the rest, such
as 100. Which form it is depends on the last two digits, so 103 goes with 3 and 111 with 11.

    messages : Int -> String
    messages =
        plural
            { zero = \_ -> "لا رسائل"
            , one = \_ -> "رسالة واحدة"
            , two = \_ -> "رسالتان"
            , few = \n -> String.fromInt n ++ " رسائل"
            , many = \n -> String.fromInt n ++ " رسالة"
            , other = \n -> String.fromInt n ++ " رسالة"
            }

    List.map messages [ 0, 1, 2, 3, 11, 100 ]
    --> [ "لا رسائل", "رسالة واحدة", "رسالتان", "3 رسائل", "11 رسالة", "100 رسالة" ]

Each form is a function of the number, so it can leave the number out, or write it with
[`toArabicDigits`](#toArabicDigits), or give `Html`. The rule is the one of the Unicode CLDR.

-}
plural :
    { zero : Int -> a
    , one : Int -> a
    , two : Int -> a
    , few : Int -> a
    , many : Int -> a
    , other : Int -> a
    }
    -> Int
    -> a
plural forms number =
    let
        count =
            abs number

        lastTwo =
            modBy 100 count
    in
    if count == 0 then
        forms.zero number

    else if count == 1 then
        forms.one number

    else if count == 2 then
        forms.two number

    else if lastTwo >= 3 && lastTwo <= 10 then
        forms.few number

    else if lastTwo >= 11 then
        forms.many number

    else
        forms.other number
