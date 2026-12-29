# WhatsApp dates for ExifTool

WhatsApp takes the date out of the photos and videos it sends. The day, and often the time, is still in the file name. These settings teach [ExifTool](https://exiftool.org/) to read it and to write it back into the file.

```sh
# look first: this changes nothing
exiftool -config whatsapp.config -@ whatsapp-look.args -common_args "WhatsApp Images"

# write the dates
exiftool -config whatsapp.config -@ whatsapp-dates.args -common_args "WhatsApp Images"
```

Photos get `DateTimeOriginal` and `CreateDate`, videos their QuickTime dates (in universal time, worked out from the computer's time zone), voice notes and documents the date of the file. A file that already has its own date is left alone. Originals stay next to the changed photos and videos as `NAME_original`; `exiftool -restore_original -r FOLDER` puts them back.

Nothing changes inside a voice note or a document, only the date of the file, and ExifTool keeps no copy for that. If the old file dates matter to you, save them first. In Bash, Zsh or the Windows Command Prompt:

```sh
exiftool -csv -r -ext "*" -FileModifyDate "WhatsApp Images" > dates-before.csv

# and back
exiftool -csv=dates-before.csv -r -ext "*" "WhatsApp Images"
```

| Name | From | What it holds |
| --- | --- | --- |
| `IMG-20261227-WA0012.jpg` | Android | The day. The time becomes noon plus one second per number, so the order of the day stays |
| `WhatsApp Image 2026-12-27 at 14.05.33.jpeg` | WhatsApp Web, Windows, Mac, in any language | Day and time |
| `صورة واتساب بتاريخ 1447-05-14 في 09.56.01.jpg` | A computer on the Hijri calendar | Day and time, turned into 5 November 2025 with the Umm al-Qura calendar (years 1430 to 1480) |
| `00000012-PHOTO-2026-12-27-14-05-33.jpg` | A chat exported on an iPhone | Day and time |

With an exported chat (`_chat.txt`, or `WhatsApp Chat with ….txt`) in the same folder, Android names get the time of their message.

The date is the day the file was sent or received on WhatsApp. That can be later than the day the picture was taken, which the file no longer knows.

`whatsapp.config` adds two tags, `WhatsAppDate` and `WhatsAppDateFrom`, so you can also use it by itself:

```sh
exiftool -config whatsapp.config "-AllDates<WhatsAppDate" IMG-20261227-WA0012.jpg
```

The same rules as a page that works in the browser, for a few photos: https://arabybot.com/tools/whatsapp-photo-dates?lang=en

Written with the help of an AI assistant and tested with ExifTool on Linux and Windows on every push (`tests/test.sh`). MIT licence. Not a product of WhatsApp or Meta.
