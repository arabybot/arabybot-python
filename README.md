# arabic_text

Finds Arabic words whatever their spelling, and turns phone numbers of the 22 Arab countries into E.164. For search boxes,
sign-up forms and customer lists, where one person is `أحمد`, `احمد` or `أَحْمَد`, and one number is `0100 123
4567`, `٠١٠٠١٢٣٤٥٦٧` or `+20 100 123 4567`. A Crystal shard without dependencies.

```yaml
dependencies:
  arabic_text:
    github: arabybot/arabic_text.cr
```

```crystal
require "arabic_text"

text = "وصل طلب أحْمَد أمس"
ArabicText.includes?(text, "احمد") # => true
ArabicText.find(text, "احمد") # => 8..13

ArabicText.phone("٠١٠٠ ١٢٣ ٤٥٦٧", "EG").to_s # => "+201001234567"
```

## Phone numbers

`phone` reads a number as people write it. The second argument is the country in which it was written, as an ISO code. A
number that begins with `+` or `00` needs none.

```crystal
ArabicText.phone("00966 50 123 4567").try(&.country) # => "SA"
ArabicText.phone("050-1234567", "AE").to_s # => "+971501234567"
ArabicText.phone("0100 123 4567", "EG").try(&.mobile?) # => true
ArabicText.phone("02 2391 2345", "EG").try(&.mobile?) # => false
ArabicText.phone("0100 123 456", "EG") # => nil
```

The answer is `nil` when a number does not fit the numbering plan, or when the text holds two numbers. `mobile` is `nil` for
a few ranges of Tunisia and Bahrain that the plan gives to mobiles and landlines alike. Premium-rate numbers are left out. A
correct number is not always one that is in use.

What a mobile number looks like in each country, with the networks, is in [this
table](https://arabybot.com/tools/arab-phone-number-checker?lang=en). The plans come from Google's
[libphonenumber](https://github.com/google/libphonenumber), version 9.0.46.

## Words

`find` gives the first place as a range of characters of the original text, `find_all` gives all of them, for example to mark
the word on a page. The search looks for a part of a word, so `مدرسة` is found in `المدرسة`. It knows nothing
about grammar: `كتاب` does not find `كتب`.

`normalize` gives the spelling that the search compares. Keep it in a column of its own, do not show it:

| Typed | Becomes |
|---|---|
| `أ إ آ ٱ` | `ا` |
| `ى ئ` and the Persian `ی` | `ي` |
| `ؤ` | `و` |
| `ة` | `ه`, or stays with `teh_marbuta: false` |
| the Persian and Urdu `ک ہ` | `ك ه` |
| vowel signs, Quran marks, tatweel, marks of direction | nothing |
| joined shapes from old programs and PDF files, `ﻣﺤﻤﺪ` | letters, `محمد` |
| `٠١٢` and `۰۱۲` | `012` |

```crystal
ArabicText.normalize("مُحَمَّـد  أَحْمَد") # => "محمد احمد"
ArabicText.normalize("مدرسة", teh_marbuta: false) # => "مدرسة"
ArabicText.strip_marks("الـعَـرَبِيَّة") # => "العربية"
ArabicText.ascii_digits("١٬٢٥٠٫٧٥") # => "1,250.75"
ArabicText.arabic_digits("2026") # => "٢٠٢٦"
ArabicText.persian_digits("2026") # => "۲۰۲۶"
```

## Tests

`crystal spec` runs the examples of this page, a mobile number of each country and 2,100 texts and numbers, whose answers
come from [the same rules in PostgreSQL](https://github.com/arabybot/pg-arabic).

Written with the help of an AI assistant. Questions and faults: open an issue.

Made by [ArabyBot](https://arabybot.com/?lang=en), customer messages in Arabic on WhatsApp, Instagram and Messenger.

MIT License. The numbering plans are under the Apache License 2.0, see `NOTICE`.
