port module Main exposing (main)

{-| Answers the cases of compare.js.
-}

import ArabicText


port cases : (List ( String, String ) -> msg) -> Sub msg


port answers : List String -> Cmd msg


main : Program () () (List ( String, String ))
main =
    Platform.worker
        { init = \() -> ( (), Cmd.none )
        , update = \list () -> ( (), answers (List.map answer list) )
        , subscriptions = \() -> cases identity
        }


answer : ( String, String ) -> String
answer ( kind, text ) =
    case kind of
        "normalize" ->
            ArabicText.normalize text

        "strip" ->
            ArabicText.stripMarks text

        "ascii" ->
            ArabicText.toWesternDigits text

        "arabic" ->
            ArabicText.toArabicDigits text

        "plural" ->
            case String.toInt text of
                Just number ->
                    ArabicText.plural
                        { zero = always "zero"
                        , one = always "one"
                        , two = always "two"
                        , few = always "few"
                        , many = always "many"
                        , other = always "other"
                        }
                        number

                Nothing ->
                    ""

        _ ->
            ""
