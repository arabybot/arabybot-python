// Makes dist/leaflet-whatsapp-location.js for pages that load Leaflet with a script tag and use the global L.
// The module has one import and two exports, so no bundler is needed.
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';

const root = new URL('../', import.meta.url);
const {version} = JSON.parse(readFileSync(new URL('package.json', root), 'utf8'));
const source = readFileSync(new URL('src/WhatsAppLocation.js', root), 'utf8');
const body = source
	.replace("import * as L from 'leaflet';\n\n", '')
	.replace(/^export (function|class) /gm, '$1 ');
if (/^\s*(import|export)\b/m.test(body)) { throw new Error('build.mjs knows one import and plain exports only'); }

const script = `/* leaflet-whatsapp-location ${version} | MIT | github.com/arabybot/leaflet-whatsapp-location */
(function (L) {
'use strict';

${body}
L.WhatsAppLocation = WhatsAppLocation;
L.whatsappLocationUrl = whatsappLocationUrl;
}(window.L));
`;
mkdirSync(new URL('dist', root), {recursive: true});
if (process.argv.includes('--check')) {
	const now = readFileSync(new URL('dist/leaflet-whatsapp-location.js', root), 'utf8');
	if (now !== script) { throw new Error('dist is old: run npm run build'); }
} else {
	writeFileSync(new URL('dist/leaflet-whatsapp-location.js', root), script);
	writeFileSync(new URL('dist/leaflet-whatsapp-location.css', root), readFileSync(new URL('src/leaflet-whatsapp-location.css', root)));
}
