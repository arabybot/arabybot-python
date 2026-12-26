# What counts as the same

These tables are read from the code when this page is built.

```{eval-rst}
.. autofunction:: arabic_search.normalize
```

The function does five things, in this order.

## 1. Joined shapes become letters

Old programs and PDF files store a letter in the shape it has at the beginning, in the middle or at the end of a word, or a whole word as
one sign. Those are signs of their own in Unicode, from U+FB50 to U+FDFF and from U+FE70 to U+FEFC. They become the ordinary letters:

```pycon
>>> from arabic_search import normalize
>>> normalize("\ufe8d\ufeeb\ufefc")
'اهلا'
>>> normalize("\ufdf2")
'الله'
```

Some of these programs also store a line from its end to its beginning. The order of the letters is not changed here, so such a text has
to be repaired before it is saved.

## 2. Marks are left out

Vowel signs, shadda, the long line called tatweel, the marks of the Quran, and invisible signs that control the direction:

```{spans} MARKS
```

```pycon
>>> normalize("مُحَمَّد"), normalize("محـــمد"), normalize("\u200fمحمد")
('محمد', 'محمد', 'محمد')
```

## 3. Letters with one sound and several spellings

```{letters}
```

```pycon
>>> normalize("مؤسسة الأمل"), normalize("موسسه الامل")
('موسسه الامل', 'موسسه الامل')
```

A hamza on its own, `ء`, stays. `سماء` and `سما` are different.

## 4. Digits and capital letters

Arabic digits (`٠` to `٩`), Persian digits (`۰` to `۹`) and wide digits (`０` to `９`) become `0` to `9`. The capital letters of English
and of the western European languages become small:

```pycon
>>> normalize("شارع ٢٦ يوليو - Building B")
'شارع 26 يوليو - building b'
```

## 5. Spaces

Several spaces, tabs and line breaks become one space, and those at both ends go:

```{spans} SPACES
```

```pycon
>>> normalize("  عبد   الرحمن ")
'عبد الرحمن'
```

A space between two words stays a space, so `عبد الرحمن` and `عبدالرحمن` are different.

## What can surprise you

Some different words become the same. `على` (on) and `علي` (a name) do, and so do `كرة` (ball) and `كره` (hatred). For finding a person or a
product that is welcome, because people type both ways. For counting words in texts it is not.
