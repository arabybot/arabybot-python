# Arabic text

`أحمد`, `احمد` and `أحْمَد` are the same name, and people type all three. A search with `String.contains` finds one of them.
This package finds them all. It also reads numbers from an Arabic keyboard and picks the right one of the six forms that an
Arabic noun takes after a number.

```sh
elm install arabybot/elm-arabic-text
```

## A list that filters while somebody types

```elm
import ArabicText


view : Model -> Html Msg
view model =
    div []
        [ input [ dir "auto", value model.search, onInput Search ] []
        , ul [] (List.map (viewName model.search) (List.filter (ArabicText.contains model.search) model.names))
        ]


viewName : String -> String -> Html msg
viewName search name =
    li [ dir "auto" ] (List.map viewPart (ArabicText.highlight search name))


viewPart : ArabicText.Part -> Html msg
viewPart part =
    case part of
        ArabicText.Found string ->
            mark [] [ text string ]

        ArabicText.Plain string ->
            text string
```

`highlight` cuts the name as it was written, so the vowel signs stay where they were. An empty search keeps the whole list.

| Typed | The search sees |
|---|---|
| `أ إ آ ٱ` | `ا` |
| `ى ئ` and the Persian `ی` | `ي` |
| `ؤ` | `و` |
| `ة` | `ه` |
| the Persian and Urdu `ک ہ` | `ك ه` |
| vowel signs, Quran marks, tatweel, marks of direction | nothing |
| joined shapes from old programs and PDF files, `ﻣﺤﻤﺪ` | letters, `محمد` |
| `٠١٢` and `۰۱۲` | `012` |

These are rules of spelling, not of grammar: `كتاب` does not find `كتب`. How far such rules go, next to stemming and to
trigrams, is measured in [this comparison](https://arabybot.com/reports/arabic-search-postgresql?lang=en).

To sort a list, or to group names that differ only in spelling, use `normalize`:

```elm
List.sortBy ArabicText.normalize [ "ياسمين", "أحمد", "باسم", "إبراهيم" ]
--> [ "إبراهيم", "أحمد", "باسم", "ياسمين" ]
```

## Numbers

`String.toInt "١٢"` is `Nothing`, so a form refuses a quantity that was typed correctly.

```elm
ArabicText.toInt "١٬٢٥٠"
--> Just 1250

ArabicText.toFloat "٣٫٥"
--> Just 3.5

ArabicText.toArabicDigits "2026"
--> "٢٠٢٦"
```

## Counting

```elm
orders : Int -> String
orders =
    ArabicText.plural
        { zero = \_ -> "لا طلبات"
        , one = \_ -> "طلب واحد"
        , two = \_ -> "طلبان"
        , few = \n -> String.fromInt n ++ " طلبات"
        , many = \n -> String.fromInt n ++ " طلبًا"
        , other = \n -> String.fromInt n ++ " طلب"
        }


List.map orders [ 0, 1, 2, 5, 11, 100 ]
--> [ "لا طلبات", "طلب واحد", "طلبان", "5 طلبات", "11 طلبًا", "100 طلب" ]
```

## Tests

The tests run the examples of the documentation and 800 texts whose answers come from
[the same rules in PostgreSQL](https://github.com/arabybot/pg-arabic). The plural forms are compared with
`Intl.PluralRules` for the numbers up to 100,000.

Written with the help of an AI assistant. Questions and faults: open an issue.

Made by [ArabyBot](https://arabybot.com/?lang=en), customer messages in Arabic on WhatsApp, Instagram and Messenger.
