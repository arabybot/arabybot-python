# Arabic Text Repair for QGIS

Turns Arabic attributes that show as symbols back into Arabic.

![The same layer before and after](docs/before-after.png)

| in the attribute table | after |
| --- | --- |
| `Ø§Ù„Ù‚Ø§Ù‡Ø±Ø©` | القاهرة |
| `ط§ظ„ظ‚ط§ظ‡ط±ط©` | القاهرة |
| `ÇáÞÇåÑÉ` | القاهرة |
| `ﺍﻟﻘﺎﻫﺮﺓ` (separate shapes, from a drawing or a PDF) | القاهرة |
| `ةرهاقلا` (reversed) | القاهرة |

It also repairs text that was damaged two or three times in a row, and letters that were written out as codes (`&#1575;`, `\u0627`, `%D8%A7`).

## What it does

**Repair Arabic text** (Processing Toolbox, or *Vector › Arabic Text Repair*) looks at every value by itself, so a table where only some rows are damaged is safe. Values that are fine stay exactly as they are, in every language: `déjà vu`, `İstanbul`, `Straße`, `東京都`. The result is a new layer. The names of the fields can be repaired too, and all digits can be written as `0123` or as `٠١٢٣`.

To repair a layer without making a new one, start editing, choose *Edit Features In-Place* in the Processing Toolbox and run the same tool.

**Find damaged Arabic text** lists each damaged value next to its repaired text, with what had happened to it, and changes nothing. A good first step for a big layer.

**Expression functions**, for labels, filters and the field calculator:

```
repair_arabic("NAME_AR")
is_damaged_arabic("NAME_AR")
```

## When a different step is enough

If a whole shapefile shows symbols, try its encoding first: *Layer Properties › Source › Data source encoding*. That cures a file that was opened with the wrong encoding. This plugin is for text that is already stored wrong, which no encoding can show correctly.

Letters that were replaced by question marks (`????`) are gone, and no tool can bring them back. The plugin counts them, so that you know which values to take from the original file.

## Good to know

- Everything runs on your computer. The plugin contacts no server.
- The windows are in English, Arabic and French, following the language of QGIS.
- QGIS 3.34 or later, QGIS 4 included. Everything is plain Python, with nothing else to install.
- It repairs Persian and Urdu letters as well.

A longer guide with pictures is at [arabyhost.com/en/qgis](https://arabyhost.com/qgis/).

## Working on the code

The plugin is the folder `arabic_text_repair`. `arabic.py` does the repair and does not need QGIS:

```
python3 -m unittest discover tests
```

The code was written with an AI coding assistant. Before each version, a script drives the plugin inside real QGIS windows (3.34, 3.44 and 4.4) in the three languages: both tools, an edit in place, the functions, and switching the plugin off and on. Bug reports are welcome in the [issue tracker](https://gitlab.com/arabyhost/qgis-arabic-text-repair/-/issues).

## Licence

GPL 3 or later. Made by [ArabyHost](https://arabyhost.com). Map in the pictures: © OpenStreetMap contributors.
