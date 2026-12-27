# WhatsApp Links for QGIS

Open a WhatsApp chat from a feature on the map, add chat links to a whole layer, and share a place in two clicks.

![A place on the map with the message that will be shared](docs/map.png)

## What it does

**Add WhatsApp links** (Processing Toolbox). Choose a layer, the field with the phone number and the country of the numbers that do not start with `+`. The result is a new layer with two more fields:

| field | what it holds |
| --- | --- |
| `whatsapp` | a link such as `https://wa.me/201001234567?text=Hello%20Mona` |
| `whatsapp_note` | why a number could not be used, for example “Egypt has no number like this one. Is a digit missing?” |

Numbers may be written in any usual way: `0100 123 4567`, `+20 100 123 4567`, `0020 100…` or `٠١٠٠١٢٣٤٥٦٧`. The message can hold fields and expressions, as in a print layout: `Hello [% "name" %], order [% "order_no" %]`. A link to the place of each feature can follow it, whatever the reference system of the layer.

**Open chats from the map** adds an action to a layer. Choose *Run Feature Action* in the toolbar, click a feature, and its chat opens with your message already written. The action also shows in the attribute form.

**Share a place on WhatsApp** is a map tool. Click a feature or any point: you get a message with the name of the place, your note and a link to Google Maps or OpenStreetMap. Open it in WhatsApp and choose the chat there, or copy it.

**Expression functions**, for labels, map tips, forms, reports and the field calculator:

```
whatsapp_link("phone", 'EG', 'Order ' || "order_no")
whatsapp_number('٠١٠٠١٢٣٤٥٦٧', 'EG')          → 201001234567
map_link($geometry, 'osm')                     → https://www.openstreetmap.org/?mlat=…
```

The country is an ISO code (`EG`), a calling code (`20`) or a name in English, Arabic or French.

## Good to know

- Nothing is sent by the plugin. It writes links, and WhatsApp opens when somebody clicks one.
- It works without an account or a key, and it contacts no server.
- Menus: *Web › WhatsApp Links*. The windows are in English, Arabic and French, following the language of QGIS.
- QGIS 3.34 or later, QGIS 4 included. Everything is plain Python, with nothing else to install.

A longer guide with pictures is at [arabybot.com/qgis](https://arabybot.com/qgis/).

## Where the number rules come from

`regions.json` holds the rules of each country from Google's [libphonenumber](https://github.com/google/libphonenumber) (Apache License 2.0), in a shorter form.

## Working on the code

The plugin is the folder `whatsapp_links`. The parts that do not need QGIS have their own tests:

```
python3 -m unittest discover tests
```

The code was written with an AI coding assistant. Before each version, a script drives the plugin inside real QGIS windows (3.34, 3.44 and 4.4) in the three languages: the tool, the map click, the action, the functions, and switching the plugin off and on. Bug reports are welcome in the [issue tracker](https://gitlab.com/arabybot/qgis-whatsapp-links/-/issues).

## Licence

GPL 3 or later. Made by [ArabyBot](https://arabybot.com). Not affiliated with WhatsApp or Meta. Map in the pictures: © OpenStreetMap contributors.
