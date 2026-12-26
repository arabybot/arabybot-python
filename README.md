# arabic_text

The same Arabic word is typed in many ways: `أحمد`, `احمد`, `أَحْمَد`. A phone number too: `0100 123 4567`, `٠١٠٠١٢٣٤٥٦٧`,
`+20 100 123 4567`. This Ruby library finds the word whatever its spelling, and gives the number one form.

```ruby
require "arabic_text"

text = "وصل طلب أحْمَد أمس"
ArabicText.match?(text, "احمد") # => true
ArabicText.find(text, "احمد") # => 8..13
text[ArabicText.find(text, "احمد")] # => "أحْمَد"

ArabicText.phone("٠١٠٠ ١٢٣ ٤٥٦٧", "EG").e164 # => "+201001234567"
```

It is plain Ruby, 3.2 or later, without dependencies.

## Install

In the `Gemfile`:

```
gem "arabic_text", github: "arabybot/arabic_text", tag: "v1.0.0"
```

## Words

`normalize` gives one spelling, for comparing and for a search column. It is not for showing.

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

```ruby
ArabicText.normalize("مُحَمَّـد  أَحْمَد") # => "محمد احمد"
ArabicText.normalize("مدرسة", teh_marbuta: false) # => "مدرسة"
ArabicText.strip_marks("الـعَـرَبِيَّة") # => "العربية"
ArabicText.ascii_digits("١٬٢٥٠٫٧٥") # => "1,250.75"
ArabicText.arabic_digits("2026") # => "٢٠٢٦"
ArabicText.persian_digits("2026") # => "۲۰۲۶"
```

`find` gives the first place as a range of characters of the original text, `find_all` gives all of them, for example to
mark the word on a page. The search looks for a part of a word, so `مدرسة` is found in `المدرسة`. It knows nothing about
grammar: `كتاب` does not find `كتب`. For that there are stemmers, such as `ar-stemmer`.

In Rails, keep the normalized name in a column of its own:

```rb
class Customer < ApplicationRecord
  before_save { self.search_name = ArabicText.normalize(name) }
  scope :named, ->(word) { where("search_name LIKE ?", "%#{sanitize_sql_like(ArabicText.normalize(word))}%") }
end
```

PostgreSQL 16 and later can also do it alone, with a collation:
[ten ways to search Arabic in PostgreSQL, measured](https://arabybot.com/reports/arabic-search-postgresql?lang=en).

## Phone numbers

`phone` reads numbers of the 22 Arab countries as people write them, and answers `nil` when a number does not fit the
numbering plan, or when the text holds two numbers.

```ruby
ArabicText.phone("00966 50 123 4567").country # => "SA"
ArabicText.phone("050-1234567", "AE").to_s # => "+971501234567"
ArabicText.phone("02 2391 2345", "EG").mobile? # => false
ArabicText.phone("0100 123 456", "EG") # => nil
```

The second argument is the country in which the number was written, as an ISO code. A number that begins with `+` or `00`
needs none. `mobile` is `nil` for a few ranges of Tunisia and Bahrain that the plan gives to mobiles and landlines alike.
Premium-rate numbers are left out. A correct number is not always one that is in use.

The plans come from Google's [libphonenumber](https://github.com/google/libphonenumber), version 9.0.46. For the numbers of
all countries use a full port of it, such as `phonelib`.

## Tests

`bundle exec rake` runs the examples of this page, a mobile number of each country and 2,100 texts and numbers, whose
answers come from [the same rules in PostgreSQL](https://github.com/arabybot/pg-arabic).

Written with the help of an AI assistant. Questions and faults: open an issue.

Made by [ArabyBot](https://arabybot.com/?lang=en), customer messages in Arabic on WhatsApp, Instagram and Messenger.

MIT License. The numbering plans are under the Apache License 2.0, see `NOTICE`.
