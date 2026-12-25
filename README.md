# maplibre-whatsapp-location

[![Tests](https://github.com/arabybot/maplibre-whatsapp-location/actions/workflows/test.yml/badge.svg)](https://github.com/arabybot/maplibre-whatsapp-location/actions/workflows/test.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

A [MapLibre GL JS](https://maplibre.org/maplibre-gl-js/docs/) control for shops and services that go to their customers. A pin stands on the centre of the map, the visitor moves the map until the pin is on the right door, and one press opens WhatsApp with the place already written in a message to your number.

It was made for cities where a written address is "behind the mosque, third door". The panel comes in Arabic (right to left), English and French, and one call turns the names on the map itself into Arabic.

**[Try it, and read the guide](https://arabybot.com/integrations/maplibre?lang=en)**

- MapLibre GL JS 5 and 6, one module without dependencies
- The place is exact, also on a map that is turned, tilted or padded
- Works with touch, a mouse and the keyboard, because the map moves and the pin stays
- No account, no key and no request to any server of ours: the link is made in the visitor's browser

## Use it

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/maplibre-gl@6.23.1/dist/maplibre-gl.css">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/arabybot/maplibre-whatsapp-location@1.0.0/src/style.css">

<div id="map" style="height: 420px"></div>

<script type="module">
  import {Map} from 'https://cdn.jsdelivr.net/npm/maplibre-gl@6.23.1/dist/maplibre-gl.mjs';
  import {WhatsAppLocation, setLabelLanguage} from 'https://cdn.jsdelivr.net/gh/arabybot/maplibre-whatsapp-location@1.0.0/src/index.js';

  const map = new Map({
    container: 'map',
    style: 'https://tiles.openfreemap.org/styles/bright',
    center: [31.2357, 30.0444],
    zoom: 15
  });
  setLabelLanguage(map, 'ar');
  map.addControl(new WhatsAppLocation({phone: '201001234567', language: 'ar'}));
</script>
```

The map in this example comes from [OpenFreeMap](https://openfreemap.org), which needs no key. Any MapLibre style works.

With a bundler, install it from GitHub with `npm install github:arabybot/maplibre-whatsapp-location`, then import `maplibre-whatsapp-location` and `maplibre-whatsapp-location/style.css`.

## Options

| Option | Default | What it does |
| --- | --- | --- |
| `phone` | | Your WhatsApp number with the country code. Required |
| `message` | a short sentence with `{link}` | The words of the message. `{link}`, `{lat}` and `{lng}` are filled in |
| `language` | `'en'` | Language of the panel: `'ar'`, `'en'` or `'fr'` |
| `texts` | | Other words for the panel: `hint`, `closer`, `locate`, `send`, `searching`, `failed` |
| `placeLink` | `'google'` | Which map opens for you: `'google'`, `'osm'`, or a function that gets `{lat, lng, zoom}` and returns a link |
| `minZoom` | `14` | The send button waits until the map is at least this close |
| `locate` | `true` | Show the "My location" button. Browsers give a location to pages on HTTPS only |

The panel stands at the bottom left. `map.addControl(control, 'top-right')` moves it, as for any control.

`getUrl()` returns the link for the place under the pin, or `null` while the map is too far away.

## Keep the place in your order too

The map fires `whatsapplocation` when the visitor presses send:

```js
map.on('whatsapplocation', ({lngLat, url}) => {
  document.querySelector('#order-lat').value = lngLat.lat;
  document.querySelector('#order-lng').value = lngLat.lng;
});
```

## Arabic names on the map

Many styles write a street in Latin letters first and in Arabic after it. `setLabelLanguage(map, 'ar')` changes every label to its Arabic name, and keeps the local name where the map data has no Arabic one. Road numbers stay. It reads the `name:ar` field of the [OpenMapTiles](https://openmaptiles.org/docs/schema/) schema, which OpenFreeMap and others use.

MapLibre GL JS 6.9 and later joins Arabic letters by itself. For version 5 and for 6.0 to 6.8, load the [right-to-left text plugin](https://maplibre.org/maplibre-gl-js/docs/API/functions/setRTLTextPlugin/) as before.

## Only the link, for a popup

```js
import {whatsappLocationUrl} from 'maplibre-whatsapp-location';

const popup = new Popup().setHTML(`<a href="${whatsappLocationUrl({lat: 30.0444, lng: 31.2357}, {
  phone: '201001234567',
  message: 'I am coming to this branch: {link}'
})}">Ask this branch on WhatsApp</a>`);
```

## What it does not do

- It opens WhatsApp with the message written. The visitor still presses send there.
- It sends a link to a map, not WhatsApp's own location card. WhatsApp has no web address for that card.
- It does not search for addresses. Put a [geocoder control](https://github.com/maplibre/maplibre-gl-geocoder) beside it for that.

## Tests

`npm install && npx playwright install && npm test` checks the types and runs the control with MapLibre GL JS 5 and 6 in Chromium, Firefox and WebKit.

There is [the same control for Leaflet](https://github.com/arabybot/leaflet-whatsapp-location).

Made by [ArabyBot](https://arabybot.com). Not affiliated with WhatsApp or MapLibre. MIT licence.
