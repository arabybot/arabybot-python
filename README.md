# arabictext

The same Arabic word is typed in many ways: `أحمد`, `احمد`, `أَحْمَد`. A phone number too: `0100 123 4567`, `٠١٠٠١٢٣٤٥٦٧`,
`+20 100 123 4567`. This V module finds the word whatever its spelling, and gives the number one form. It needs only the
standard library.

```sh
v install arabybot.arabictext
```

## Words

```v
import arabybot.arabictext

text := 'وصل طلب أحْمَد أمس'
println(arabictext.contains(text, 'احمد')) // true
if place := arabictext.find(text, 'احمد') {
	println('${place.start} to ${place.end}: ${text[place.start..place.end]}') // 14 to 26: أحْمَد
}

println(arabictext.normalize('مُحَمَّـد  أَحْمَد')) // محمد احمد
println(arabictext.normalize('مدرسة', keep_teh_marbuta: true)) // مدرسة
println(arabictext.strip_marks('الـعَـرَبِيَّة')) // العربية
println(arabictext.ascii_digits('١٬٢٥٠٫٧٥')) // 1,250.75
println(arabictext.arabic_digits('2026')) // ٢٠٢٦
println(arabictext.persian_digits('2026')) // ۲۰۲۶
```

`find` gives the first place in bytes of the original text, `find_all` gives all of them. The search looks for a part of a
word, so `مدرسة` is found in `المدرسة`. It knows nothing about grammar: `كتاب` does not find `كتب`.

`normalize` gives the spelling that the search compares. Keep it in a search index, do not show it:

| Typed | Becomes |
|---|---|
| `أ إ آ ٱ` | `ا` |
| `ى ئ` and the Persian `ی` | `ي` |
| `ؤ` | `و` |
| `ة` | `ه`, or stays with `keep_teh_marbuta: true` |
| the Persian and Urdu `ک ہ` | `ك ه` |
| vowel signs, Quran marks, tatweel, marks of direction | nothing |
| joined shapes from old programs and PDF files, `ﻣﺤﻤﺪ` | letters, `محمد` |
| `٠١٢` and `۰۱۲` | `012` |

## Phone numbers

`phone` reads numbers of the 22 Arab countries as people write them. The second argument is the country in which the number
was written; a number that begins with `+` or `00` needs none, and there `''` is enough.

```v
import arabybot.arabictext

for written in ['٠١٠٠ ١٢٣ ٤٥٦٧', '02 2391 2345', '00966 50 123 4567', '0100 123 456'] {
	if number := arabictext.phone(written, 'EG') {
		println('${number} ${number.country} ${number.kind}')
	} else {
		println('not a number')
	}
}
```

```
+201001234567 EG mobile
+20223912345 EG other
+966501234567 SA mobile
not a number
```

The answer is `none` when a number does not fit the numbering plan, or when the text holds two numbers. The kind is `either`
for a few ranges of Tunisia and Bahrain that the plan gives to mobiles and landlines alike. Premium-rate numbers are left
out. A correct number is not always one that is in use.

What a mobile number looks like in each country, with the networks, is in
[this table](https://arabybot.com/tools/arab-phone-number-checker?lang=en). The plans come from Google's
[libphonenumber](https://github.com/google/libphonenumber), version 9.0.46.

## Tests

`v test .` runs a mobile number of each country and 2,100 texts and numbers, whose answers come from
[the same rules in PostgreSQL](https://github.com/arabybot/pg-arabic).

Written with the help of an AI assistant. Questions and faults: open an issue.

Made by [ArabyBot](https://arabybot.com/?lang=en), customer messages in Arabic on WhatsApp, Instagram and Messenger.

MIT License. The numbering plans are under the Apache License 2.0, see `NOTICE`.
