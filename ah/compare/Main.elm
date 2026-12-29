port module Main exposing (main)

{-| Reads names and gives their ASCII form, or the problem. Started by compare.js.
-}

import DomainName


port names : (List String -> msg) -> Sub msg


port answers : List ( String, String ) -> Cmd msg


main : Program () () (List String)
main =
    Platform.worker
        { init = \() -> ( (), Cmd.none )
        , update = \typed () -> ( (), answers (List.map answer typed) )
        , subscriptions = \() -> names identity
        }


answer : String -> ( String, String )
answer typed =
    case DomainName.fromString typed of
        Ok name ->
            ( DomainName.toAscii name, DomainName.toString name )

        Err problem ->
            ( "", DomainName.problemToString problem )
