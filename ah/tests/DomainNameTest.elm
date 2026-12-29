module DomainNameTest exposing (suite)

import DomainName exposing (Problem(..))
import Expect
import Fuzz
import Test exposing (Test, describe, fuzz, test)


suite : Test
suite =
    describe "DomainName"
        [ describe "what people paste"
            [ reads "example.com" "example.com"
            , reads "https://www.Example.com/contact?x=1" "www.example.com"
            , reads "http:\\\\example.com\\contact" "example.com"
            , reads "//example.com" "example.com"
            , reads "example.com//contact" "example.com"
            , reads "example.com?next=https://other.example" "example.com"
            , reads "example.com/@sara" "example.com"
            , reads "https://sara:secret@example.com/" "example.com"
            , reads "example.com:8080" "example.com"
            , reads "example.com." "example.com"
            , reads "  example.com\n" "example.com"
            , reads "\u{200F}example.com\u{200E}" "example.com"
            , reads "ｅｘａｍｐｌｅ．ｃｏｍ" "example.com"
            , reads "1.example.com" "1.example.com"
            , reads "xn--mgbh0fb.xn--mgberp4a5d4ar" "مثال.السعودية"
            , reads "XN--BCHER-KVA.example" "bücher.example"
            ]
        , describe "for DNS"
            [ writes "مثال.السعودية" "xn--mgbh0fb.xn--mgberp4a5d4ar"
            , writes "Bücher.example" "xn--bcher-kva.example"
            , writes "BÜCHER.example" "xn--bcher-kva.example"
            , writes "例え。テスト" "xn--r8jz45g.xn--zckzah"
            , writes "faß.example" "xn--fa-hia.example"
            , writes "paral·lel.example" "xn--parallel-koa.example"
            , writes "موقع1.example" "xn--1-znc0alp.example"
            , writes "น้ำ.example" "xn--q3c4c8cq.example"
            , writes "paraŀlel.example" "xn--parallel-koa.example"
            , writes "example.com" "example.com"
            ]
        , describe "problems"
            [ refuses "" Empty
            , refuses "  " Empty
            , refuses "https://" Empty
            , refuses "example" NoExtension
            , refuses "localhost:3000" NoExtension
            , refuses "sara@example.com" Email
            , refuses "mailto:sara@example.com" Email
            , refuses "192.168.1.1" IpAddress
            , refuses "[::1]" IpAddress
            , refuses "2001:db8::1" IpAddress
            , refuses "example.123" (NumericExtension "123")
            , refuses "example.0x1f" (NumericExtension "0x1f")
            , refuses "xn--i-7iq.example" (BadAscii "xn--i-7iq")
            , refuses "example..com" EmptyLabel
            , refuses ".com" EmptyLabel
            , refuses "." EmptyLabel
            , refuses "my shop.com" (NotAllowed ' ')
            , refuses "my_shop.com" (NotAllowed '_')
            , refuses "example,com" (NotAllowed ',')
            , refuses "i❤.example" (NotAllowed '❤')
            , refuses "مُحمد.example" (NotAllowed 'ُ')
            , refuses "عربـي.example" (NotAllowed 'ـ')
            , refuses "a·b.example" (NotAllowed '·')
            , refuses "-shop.com" (HyphenAtEdge "-shop")
            , refuses "shop-.com" (HyphenAtEdge "shop-")
            , refuses "ab--cd.com" (ReservedHyphens "ab--cd")
            , refuses "́a.com" (StartsWithMark "́a")
            , refuses "موقعshop.com" (MixedDirections "موقعshop")
            , refuses "1موقع.com" (MixedDirections "1موقع")
            , refuses "1shop.السعودية" (MixedDirections "1shop")
            , refuses "موقع٢2.com" (MixedDigits "موقع٢2")
            , refuses "xn--a.com" (BadAscii "xn--a")
            , refuses "xn--shop-.com" (BadAscii "xn--shop-")
            , refuses "xn--.com" (BadAscii "xn--")
            , refuses (String.repeat 64 "a" ++ ".com") (LabelTooLong (String.repeat 64 "a"))
            , refuses (String.repeat 60 "ع" ++ ".com") (LabelTooLong (String.repeat 60 "ع"))
            , refuses (String.repeat 5 (String.repeat 50 "a" ++ ".") ++ "com") TooLong
            , is "the longest label" (Result.map DomainName.toString (DomainName.fromString (String.repeat 63 "a" ++ ".com"))) (Ok (String.repeat 63 "a" ++ ".com"))
            , is "a sentence" (DomainName.problemToString (NotAllowed '_')) "“_” can not stand in a domain name."
            ]
        , describe "parts"
            [ is "labels" (Result.map DomainName.labels (DomainName.fromString "shop.example.com")) (Ok [ "shop", "example", "com" ])
            , is "extension" (Result.map DomainName.extension (DomainName.fromString "example.com")) (Ok "com")
            , is "withoutWww" (Result.map (DomainName.withoutWww >> DomainName.toString) (DomainName.fromString "www.example.com")) (Ok "example.com")
            , is "www.com" (Result.map (DomainName.withoutWww >> DomainName.toString) (DomainName.fromString "www.com")) (Ok "www.com")
            , is "isAscii" (List.map (DomainName.fromString >> Result.map DomainName.isAscii) [ "example.com", "bücher.com" ]) [ Ok True, Ok False ]
            ]
        , fuzz Fuzz.string "any text gives an answer, and a name that was read is read again" <|
            \typed ->
                case DomainName.fromString (typed ++ ".com") of
                    Ok name ->
                        Expect.all
                            [ \() -> Expect.equal (Ok name) (DomainName.fromString (DomainName.toString name))
                            , \() -> Expect.equal (Ok name) (DomainName.fromString (DomainName.toAscii name))
                            ]
                            ()

                    Err _ ->
                        Expect.pass
        ]


reads : String -> String -> Test
reads typed name =
    is (Debug.toString typed ++ " is " ++ name) (Result.map DomainName.toString (DomainName.fromString typed)) (Ok name)


writes : String -> String -> Test
writes typed name =
    is typed (Result.map DomainName.toAscii (DomainName.fromString typed)) (Ok name)


refuses : String -> Problem -> Test
refuses typed problem =
    test ("no: " ++ Debug.toString typed) (\_ -> Expect.equal (Err problem) (DomainName.fromString typed))


is : String -> a -> a -> Test
is name actual expected =
    test name (\_ -> Expect.equal expected actual)
