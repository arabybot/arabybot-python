module ArabicTextTest exposing (suite)

import ArabicText exposing (Part(..))
import Expect
import Fuzz exposing (Fuzzer)
import Test exposing (Test, describe, fuzz, fuzz2, test)


suite : Test
suite =
    describe "ArabicText"
        [ describe "contains"
            [ is "a name with vowel signs" (ArabicText.contains "احمد" "وصل طلب أحْمَد أمس") True
            , is "a list" (List.filter (ArabicText.contains "منى") [ "مني", "مُنَى", "منير", "سارة" ]) [ "مني", "مُنَى", "منير" ]
            , is "a part of a word" (ArabicText.contains "مدرسة" "المدرسة") True
            , is "no grammar" (ArabicText.contains "كتاب" "كتب") False
            , is "an empty search" (ArabicText.contains "" "سارة") True
            , is "a search of spaces" (ArabicText.contains "  " "") True
            , is "a space at the end, while typing" (ArabicText.contains "محمد " "محمد") True
            , is "several spaces" (ArabicText.contains "محمد علي" "محمد\u{00A0}  على") True
            , is "joined shapes" (ArabicText.contains "محمد" "ﻣﺤﻤﺪ") True
            , is "a phrase in one sign" (ArabicText.contains "الله عليه" "ﷺ") True
            , is "digits" (ArabicText.contains "٢٠٢٦" "سنة 2026") True
            , is "Latin letters keep their case" (ArabicText.contains "elm" "Elm") False
            ]
        , describe "highlight"
            [ is "in the middle" (ArabicText.highlight "احمد" "طلب أحْمَد أمس") [ Plain "طلب ", Found "أحْمَد", Plain " أمس" ]
            , is "the sign after the last letter" (ArabicText.highlight "محمد" "محمدٌ") [ Found "محمدٌ" ]
            , is "twice" (ArabicText.highlight "علي" "علي وعلى") [ Found "علي", Plain " و", Found "على" ]
            , is "two in a row are one piece" (ArabicText.highlight "ها" "هاها") [ Found "هاها" ]
            , is "two that share a sign" (ArabicText.highlight "ل" "ﷲ") [ Found "ﷲ" ]
            , is "nothing found" (ArabicText.highlight "منى" "سارة") [ Plain "سارة" ]
            , is "an empty search" (ArabicText.highlight "" "سارة") [ Plain "سارة" ]
            , is "an empty text" (ArabicText.highlight "منى" "") []
            , is "signs at the beginning" (ArabicText.highlight "ا" "  \u{064B}ا") [ Plain "  \u{064B}", Found "ا" ]
            , is "letters outside the first plane" (ArabicText.highlight "منى" "😀منى😀") [ Plain "😀", Found "منى", Plain "😀" ]
            , fuzz2 word sentence "the pieces are the text" <|
                \search text ->
                    ArabicText.highlight search text
                        |> List.map string
                        |> String.concat
                        |> Expect.equal text
            , fuzz2 word sentence "it finds what contains finds" <|
                \search text ->
                    if ArabicText.normalize search == "" then
                        Expect.pass

                    else
                        ArabicText.highlight search text
                            |> List.any isFound
                            |> Expect.equal (ArabicText.contains search text)
            ]
        , describe "normalize"
            [ is "vowel signs" (ArabicText.normalize "مُحَمَّـد  أَحْمَد") "محمد احمد"
            , is "sorting" (List.sortBy ArabicText.normalize [ "ياسمين", "أحمد", "باسم", "إبراهيم" ]) [ "إبراهيم", "أحمد", "باسم", "ياسمين" ]
            , is "marks of direction" (ArabicText.normalize "\u{202B}منى\u{202C}\u{200F}") "مني"
            , is "wide digits" (ArabicText.normalize "１２") "12"
            , fuzz sentence "twice is as good as once" <|
                \text ->
                    ArabicText.normalize (ArabicText.normalize text)
                        |> Expect.equal (ArabicText.normalize text)
            ]
        , describe "stripMarks"
            [ is "it can be shown" (ArabicText.stripMarks "الـعَـرَبِيَّة") "العربية"
            , is "other letters stay" (ArabicText.stripMarks "Café أى") "Café أى"
            ]
        , describe "digits"
            [ is "Arabic" (ArabicText.toWesternDigits "١٬٢٥٠٫٧٥") "1,250.75"
            , is "Persian" (ArabicText.toWesternDigits "طلب رقم ۴۵") "طلب رقم 45"
            , is "to Arabic" (ArabicText.toArabicDigits "2026") "٢٠٢٦"
            , is "to Persian" (ArabicText.toPersianDigits "2026") "۲۰۲۶"
            , fuzz Fuzz.int "there and back" <|
                \number ->
                    ArabicText.toInt (ArabicText.toArabicDigits (String.fromInt number))
                        |> Expect.equal (Just number)
            ]
        , describe "toInt"
            [ is "Arabic" (ArabicText.toInt "١٢") (Just 12)
            , is "groups and spaces" (ArabicText.toInt " ١٬٢٥٠ ") (Just 1250)
            , is "two groups" (ArabicText.toInt "١٢٬٢٥٠٬٠٠٠") (Just 12250000)
            , is "Persian, below zero" (ArabicText.toInt "-۴۵") (Just -45)
            , is "the minus of a word processor" (ArabicText.toInt "−٤٥") (Just -45)
            , is "a mark of direction" (ArabicText.toInt "\u{200F}٤٥") (Just 45)
            , is "a unit" (ArabicText.toInt "12 kg") Nothing
            , is "a fraction" (ArabicText.toInt "٣٫٥") Nothing
            , is "a Latin comma" (ArabicText.toInt "1,250") Nothing
            , is "a group of two" (ArabicText.toInt "١٬٢٥") Nothing
            , is "a first group of four" (ArabicText.toInt "١٢٣٤٬٥٦٧") Nothing
            , is "nothing" (ArabicText.toInt "") Nothing
            ]
        , describe "toFloat"
            [ is "a fraction" (ArabicText.toFloat "٣٫٥") (Just 3.5)
            , is "groups and a fraction" (ArabicText.toFloat "١٬٢٥٠٫٧٥") (Just 1250.75)
            , is "a Latin point" (ArabicText.toFloat "١٬٢٥٠.٧٥") (Just 1250.75)
            , is "a whole number" (ArabicText.toFloat "٣") (Just 3)
            , is "two points" (ArabicText.toFloat "٣٫٥٫١") Nothing
            , is "the notation of programs" (ArabicText.toFloat "1e3") Nothing
            , is "nothing" (ArabicText.toFloat " ") Nothing
            ]
        , describe "plural"
            [ is "messages" (List.map messages [ 0, 1, 2, 3, 11, 100 ]) [ "لا رسائل", "رسالة واحدة", "رسالتان", "3 رسائل", "11 رسالة", "100 رسالة" ]
            , is "the last two digits" (List.map form [ 10, 99, 101, 102, 103, 110, 111, 199, 200, 1003 ]) [ "few", "many", "other", "other", "few", "few", "many", "many", "other", "few" ]
            ]
        ]


is : String -> a -> a -> Test
is name actual expected =
    test name (\_ -> Expect.equal expected actual)


messages : Int -> String
messages =
    ArabicText.plural
        { zero = \_ -> "لا رسائل"
        , one = \_ -> "رسالة واحدة"
        , two = \_ -> "رسالتان"
        , few = \n -> String.fromInt n ++ " رسائل"
        , many = \n -> String.fromInt n ++ " رسالة"
        , other = \n -> String.fromInt n ++ " رسالة"
        }


form : Int -> String
form =
    ArabicText.plural
        { zero = always "zero"
        , one = always "one"
        , two = always "two"
        , few = always "few"
        , many = always "many"
        , other = always "other"
        }


string : Part -> String
string part =
    case part of
        Found found ->
            found

        Plain plain ->
            plain


isFound : Part -> Bool
isFound part =
    case part of
        Found _ ->
            True

        Plain _ ->
            False


letters : List Char
letters =
    String.toList "اأآىيهةولم \u{064E}\u{0651}ـ\u{200F}ﻻﷲ٣3a"


word : Fuzzer String
word =
    Fuzz.map String.fromList (Fuzz.listOfLengthBetween 0 2 (Fuzz.oneOfValues letters))


sentence : Fuzzer String
sentence =
    Fuzz.map String.fromList (Fuzz.listOfLengthBetween 0 24 (Fuzz.oneOfValues letters))
