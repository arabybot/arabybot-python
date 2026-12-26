# ArabicText.jl

Lists from Arab countries hold the same person several times: `أحمد علي`, `احمد على`, `أحْمَد  علي`. The phone numbers next to
the names are `0100 123 4567`, `٠١٠٠١٢٣٤٥٦٧` and `+20 100 123 4567`. This Julia package finds a word whatever its spelling, and
gives names and numbers one form for grouping and joining. It needs nothing but the standard library.

```julia
using Pkg
Pkg.add(url="https://github.com/arabybot/ArabicText.jl")
```

## Words

`arabic"..."` is a pattern, as `r"..."` is one. It works with `occursin`, `findfirst` and `findall`:

```julia-repl
julia> using ArabicText

julia> text = "وصل طلب أحْمَد أمس";

julia> occursin(arabic"احمد", text)
true

julia> text[findfirst(arabic"احمد", text)]
"أحْمَد"
```

The ranges are indices of the original text. The search looks for a part of a word, so `مدرسة` is found in `المدرسة`. It knows
nothing about grammar: `كتاب` does not find `كتب`. For a word in a variable there is `ArabicWord(word)`.

`normalize_arabic` gives the spelling that the search compares. Group and join by it, but do not show it:

```julia-repl
julia> names = ["أحمد علي", "احمد على", "أحْمَد  علي", "منى"];

julia> length(unique(normalize_arabic.(names)))
2
```

| Typed | Becomes |
|---|---|
| `أ إ آ ٱ` | `ا` |
| `ى ئ` and the Persian `ی` | `ي` |
| `ؤ` | `و` |
| `ة` | `ه`, or stays with `teh_marbuta=false` |
| the Persian and Urdu `ک ہ` | `ك ه` |
| vowel signs, Quran marks, tatweel, marks of direction | nothing |
| joined shapes from old programs and PDF files, `ﻣﺤﻤﺪ` | letters, `محمد` |
| `٠١٢` and `۰۱۲` | `012` |

```julia-repl
julia> strip_marks("الـعَـرَبِيَّة")
"العربية"

julia> ascii_digits("١٬٢٥٠٫٧٥")
"1,250.75"

julia> arabic_digits("2026"), persian_digits("2026")
("٢٠٢٦", "۲۰۲۶")
```

How far such rules go, next to stemming and to trigrams, is measured in
[this comparison](https://arabybot.com/reports/arabic-search-postgresql?lang=en), made in PostgreSQL.

## Phone numbers

`parse` and `tryparse` read numbers of the 22 Arab countries as people write them:

```julia-repl
julia> tryparse(ArabPhone, "٠١٠٠ ١٢٣ ٤٥٦٧"; country="EG")
ArabPhone("+201001234567", "EG", true)

julia> parse(ArabPhone, "00966 50 123 4567").country
"SA"

julia> ismobile(parse(ArabPhone, "02 2391 2345"; country="EG"))
false

julia> tryparse(ArabPhone, "0100 123 456"; country="EG") === nothing
true
```

`country` is the one in which the number was written, as an ISO code. A number that begins with `+` or `00` needs none. The
last field says whether it is a mobile number. It is `missing` for a few ranges of Tunisia and Bahrain that the plan gives to
mobiles and landlines alike. A text with two numbers gives `nothing`, premium-rate numbers are left out, and a correct number
is not always one that is in use.

The plans come from Google's [libphonenumber](https://github.com/google/libphonenumber), version 9.0.46.

## Tests

`Pkg.test()` runs the examples of this page, a mobile number of each country and 2,100 texts and numbers, whose answers come
from [the same rules in PostgreSQL](https://github.com/arabybot/pg-arabic).

Written with the help of an AI assistant. Questions and faults: open an issue.

Made by [ArabyBot](https://arabybot.com/?lang=en), customer messages in Arabic on WhatsApp, Instagram and Messenger.

MIT License. The numbering plans are under the Apache License 2.0, see `NOTICE`.
