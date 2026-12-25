const TEXTS = {
	ar: {
		hint: 'حرّك الخريطة حتى يقف الدبوس على مكانك',
		closer: 'قرّب الخريطة أكثر ليكون المكان دقيقًا',
		locate: 'موقعي الآن',
		send: 'أرسل على واتساب',
		searching: 'نبحث عن موقعك…',
		failed: 'لم نصل إلى موقعك. حرّك الخريطة بيدك',
		message: 'هذا هو المكان: {link}'
	},
	en: {
		hint: 'Move the map until the pin is on your place',
		closer: 'Zoom in more, so that the place is exact',
		locate: 'My location',
		send: 'Send on WhatsApp',
		searching: 'Looking for your location…',
		failed: 'Your location is not available. Move the map by hand',
		message: 'This is the place: {link}'
	},
	fr: {
		hint: 'Déplacez la carte jusqu’à ce que l’épingle soit chez vous',
		closer: 'Zoomez davantage pour que le lieu soit précis',
		locate: 'Ma position',
		send: 'Envoyer sur WhatsApp',
		searching: 'Recherche de votre position…',
		failed: 'Position indisponible. Déplacez la carte à la main',
		message: 'Voici le lieu : {link}'
	}
};

const PLACE_LINKS = {
	google: ({lat, lng}) => `https://www.google.com/maps/search/?api=1&query=${lat}%2C${lng}`,
	osm: ({lat, lng, zoom}) => `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=${zoom}/${lat}/${lng}`
};

const PIN = '<svg viewBox="0 0 32 42" width="32" height="42" aria-hidden="true" focusable="false">' +
	'<path fill="currentColor" stroke="#fff" stroke-width="2" d="M16 1C7.7 1 1 7.6 1 15.8 1 26.6 16 41 16 41s15-14.4 15-25.2C31 7.6 24.3 1 16 1z"/>' +
	'<circle cx="16" cy="15.8" r="5.4" fill="#fff"/></svg>';

/** The number as wa.me wants it: digits only, with the country code. */
function phoneDigits(phone) {
	const digits = String(phone ?? '')
		.replace(/[\u0660-\u0669]/g, d => d.charCodeAt(0) - 0x0660)
		.replace(/[\u06F0-\u06F9]/g, d => d.charCodeAt(0) - 0x06F0)
		.replace(/\D/g, '')
		.replace(/^00/, '');
	if (!/^[1-9]\d{7,14}$/.test(digits)) {
		throw new Error(`"${phone}" is not a WhatsApp number. Write it with the country code, such as 201001234567.`);
	}
	return digits;
}

/** MapLibre counts zoom for tiles of 512 pixels, one less than the web maps that open the link. */
const webZoom = zoom => Math.round(zoom) + 1;

/**
 * The link that opens a chat with `phone` and the place already written in the message.
 * Use it alone in a popup, or let the control below keep it up to date.
 *
 * @param {{lat: number, lng: number}} lngLat the place
 * @param {{phone: string, message?: string, placeLink?: 'google' | 'osm' | Function, zoom?: number}} options
 * @returns {string}
 */
export function whatsappLocationUrl({lat, lng}, {phone, message = '{link}', placeLink = 'google', zoom = 18}) {
	// Six decimals are about 11 centimetres. A map that was dragged around the world gives longitudes past 180.
	const at = {
		lat: Number(lat.toFixed(6)),
		lng: Number((lng - 360 * Math.floor((lng + 180) / 360)).toFixed(6)),
		zoom
	};
	const link = typeof placeLink === 'function' ? placeLink(at) : PLACE_LINKS[placeLink]?.(at);
	if (!link) { throw new Error(`Unknown placeLink "${placeLink}". Use "google", "osm" or a function.`); }

	const text = message.replace(/\{(link|lat|lng)\}/g, (_, name) => (name === 'link' ? link : at[name]));
	return `https://wa.me/${phoneDigits(phone)}?text=${encodeURIComponent(text)}`;
}

/**
 * Write the names on the map in one language, and in the local language where the map has no such name.
 * Made for styles on the OpenMapTiles schema, such as OpenFreeMap's. Road numbers stay as they are.
 *
 * @param {object} map
 * @param {string} language such as `ar`
 */
export function setLabelLanguage(map, language) {
	const write = ({layers}) => {
		for (const {id, type, layout} of layers) {
			if (type === 'symbol' && JSON.stringify(layout?.['text-field'] ?? '').includes('name')) {
				map.setLayoutProperty(id, 'text-field', ['coalesce', ['get', `name:${language}`], ['get', `name_${language}`], ['get', 'name']]);
			}
		}
	};
	// Not isStyleLoaded(): that one stays false while tiles are on their way, when "style.load" is already over
	const style = map.getStyle();
	if (style) { write(style); } else { map.once('style.load', () => write(map.getStyle())); }
}

/**
 * A pin in the middle of the map and a small panel. The visitor moves the map until the pin is on the right door,
 * and sends the place to your WhatsApp number.
 *
 * The map fires `whatsapplocation` with `{lngLat, url}` when the visitor presses send.
 */
export class WhatsAppLocation {

	/**
	 * @param {object} options
	 * @param {string} options.phone your WhatsApp number with the country code
	 * @param {string} [options.message] the words around the link; `{link}`, `{lat}` and `{lng}` are filled in
	 * @param {'ar' | 'en' | 'fr'} [options.language]
	 * @param {object} [options.texts] other words for the panel
	 * @param {'google' | 'osm' | Function} [options.placeLink] which map opens on the other side
	 * @param {number} [options.minZoom] the send button waits until the map is at least this close
	 * @param {boolean} [options.locate] show the "My location" button
	 */
	constructor(options) {
		this.options = {language: 'en', placeLink: 'google', minZoom: 14, locate: true, ...options};
		phoneDigits(this.options.phone);
		this._texts = {...TEXTS[this.options.language] ?? TEXTS.en, ...this.options.texts};
	}

	getDefaultPosition() {
		return 'bottom-left';
	}

	onAdd(map) {
		this._map = map;
		const {language} = this.options;

		const panel = document.createElement('div');
		panel.className = 'maplibregl-ctrl whatsapp-location';
		panel.dir = language === 'ar' ? 'rtl' : 'ltr';
		panel.lang = TEXTS[language] ? language : 'en';

		this._hint = document.createElement('p');
		this._hint.setAttribute('role', 'status');

		this._send = document.createElement('a');
		this._send.className = 'whatsapp-location-send';
		this._send.textContent = this._texts.send;
		this._send.target = '_blank';
		this._send.rel = 'noopener';
		this._send.setAttribute('role', 'link');
		this._send.addEventListener('click', () => {
			if (this._url) { map.fire('whatsapplocation', {lngLat: map.getCenter().wrap(), url: this._url}); }
		});

		const row = document.createElement('div');
		if (this.options.locate && navigator.geolocation) {
			const button = document.createElement('button');
			button.type = 'button';
			button.textContent = this._texts.locate;
			button.addEventListener('click', () => this._locate());
			row.append(button);
		}
		row.append(this._send);
		panel.append(this._hint, row);

		this._pin = document.createElement('div');
		this._pin.className = 'whatsapp-location-pin';
		this._pin.innerHTML = PIN;
		map.getContainer().append(this._pin);

		this._panel = panel;
		this._place = () => {
			// The centre of the map is not the middle of its box when the map has padding.
			const {x, y} = map.project(map.getCenter());
			this._pin.style.transform = `translate(${x}px, ${y}px)`;
		};
		this._update = () => {
			this._place();
			this._write();
		};
		map.on('move', this._place);
		map.on('moveend', this._update);
		map.on('resize', this._update);
		this._update();
		return panel;
	}

	onRemove() {
		this._map.off('move', this._place);
		this._map.off('moveend', this._update);
		this._map.off('resize', this._update);
		this._pin.remove();
		this._panel.remove();
		this._map = undefined;
	}

	/** The WhatsApp link for the place under the pin, or `null` while the map is too far away to be exact. */
	getUrl() {
		return this._url ?? null;
	}

	_write() {
		const {phone, message, placeLink, minZoom} = this.options;
		const zoom = this._map.getZoom();
		const near = zoom >= minZoom;
		this._url = near ? whatsappLocationUrl(this._map.getCenter(), {
			phone,
			message: message ?? this._texts.message,
			placeLink,
			zoom: webZoom(zoom)
		}) : null;

		if (near) {
			this._send.href = this._url;
			this._send.removeAttribute('aria-disabled');
		} else {
			this._send.removeAttribute('href');
			this._send.setAttribute('aria-disabled', 'true');
		}
		this._say(near ? this._texts.hint : this._texts.closer);
	}

	_locate() {
		this._say(this._texts.searching);
		navigator.geolocation.getCurrentPosition(
			({coords}) => this._map?.easeTo({
				center: [coords.longitude, coords.latitude],
				zoom: Math.max(this._map.getZoom(), this.options.minZoom, 16)
			}),
			() => this._map && this._say(this._texts.failed),
			{enableHighAccuracy: true, timeout: 15000}
		);
	}

	_say(text) {
		if (this._hint.textContent !== text) { this._hint.textContent = text; }
	}
}
