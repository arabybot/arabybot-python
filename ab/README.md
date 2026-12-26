# arabic-text for GNU Octave

Arabic in the titles, axes and legends of a plot, and one spelling for Arabic words that people write in several ways. Six functions in m-files, nothing to compile.

![The same bar chart twice: with separate, reversed letters, and with arabic_label](doc/before-after.png)

```octave
pkg install "https://github.com/arabybot/octave-arabic-text/archive/refs/tags/v1.0.0.tar.gz"
pkg load arabic-text

bar ([12, 30, 21]);
set (gca, "fontname", "DejaVu Sans");
set (gca, "xticklabel", arabic_label ({"يناير", "فبراير", "مارس"}));
title (arabic_label ("مبيعات 2026"));
```

| Function | What it does |
| --- | --- |
| `arabic_label` | Joins the letters and puts them in the order in which they are seen, for `title`, `xlabel`, `legend`, `text` and tick labels |
| `arabic_normalize` | One spelling: أحمد, احمد and أحْمَد become equal, for `unique`, `ismember` and joins |
| `arabic_contains` | Whether a word stands in each text, whatever the spelling of either |
| `arabic_strip_marks` | Removes vowel signs and tatweel |
| `arabic_digits` | ١٢٣ to 123 and back, so that `str2double` can read them |
| `arabic_letters` | Counts the letters of a text |

`help arabic_label` shows the details of each one, `pkg test arabic-text` runs the tests.

## Good to know

- `arabic_label` returns a picture of the text made of the Arabic Presentation Forms. Use it in plots only and keep the original for searching and saving. The font must have these forms: DejaVu Sans does.
- It handles one line with one level of Latin words and numbers inside, which is what labels hold. It is not a full implementation of the Unicode bidirectional algorithm.
- `arabic_normalize` is for the computer. Show people the text as it was written.
- The letters of Arabic and the Persian پ چ ژ گ ک ی and ڤ are joined. Other letters of Urdu, Kurdish or Pashto pass through unjoined.

MIT licence. Made by [ArabyBot](https://arabybot.com/?lang=en), a business messaging platform in Cairo. Mistakes and wishes: [issues](https://github.com/arabybot/octave-arabic-text/issues) or support@arabybot.com. The code was written with an AI assistant and is tested on Octave 8 to 10 by the workflow in this repository.
