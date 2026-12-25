/* leaflet-whatsapp-location 1.0.0 | MIT | github.com/arabybot/leaflet-whatsapp-location */
(function (L) {
'use strict';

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

/**
 * The link that opens a chat with `phone` and the place already written in the message.
 * Use it alone in a popup, or let the control below keep it up to date.
 *
 * @param {{lat: number, lng: number}} latlng the place
 * @param {{phone: string, message?: string, placeLink?: 'google' | 'osm' | Function, zoom?: number}} options
 * @returns {string}
 */
function whatsappLocationUrl(latlng, {phone, message = '{link}', placeLink = 'google', zoom = 18}) {
	const place = new L.LatLng(latlng.lat, latlng.lng).wrap();
	// Six decimals are about 11 centimetres.
	const at = {lat: Number(place.lat.toFixed(6)), lng: Number(place.lng.toFixed(6)), zoom: Math.round(zoom)};
	const link = typeof placeLink === 'function' ? placeLink(at) : PLACE_LINKS[placeLink]?.(at);
	if (!link) { throw new Error(`Unknown placeLink "${placeLink}". Use "google", "osm" or a function.`); }

	const text = message.replace(/\{(link|lat|lng)\}/g, (_, name) => (name === 'link' ? link : at[name]));
	return `https://wa.me/${phoneDigits(phone)}?text=${encodeURIComponent(text)}`;
}

/**
 * A pin in the middle of the map and a small panel under it. The visitor moves the map until the pin is on the
 * right door, and sends the place to your WhatsApp number.
 *
 * The map fires `whatsapplocation` with `{latlng, url}` when the visitor presses send.
 */
class WhatsAppLocation extends L.Control {

	onAdd(map) {
		const {phone, language, minZoom} = this.options;
		phoneDigits(phone);
		this._texts = {...TEXTS[language] ?? TEXTS.en, ...this.options.texts};

		const panel = document.createElement('div');
		panel.className = 'leaflet-whatsapp-location';
		panel.dir = language === 'ar' ? 'rtl' : 'ltr';
		panel.lang = TEXTS[language] ? language : 'en';

		this._hint = document.createElement('p');
		this._hint.setAttribute('role', 'status');

		this._send = document.createElement('a');
		this._send.className = 'leaflet-whatsapp-location-send';
		this._send.textContent = this._texts.send;
		this._send.target = '_blank';
		this._send.rel = 'noopener';
		this._send.setAttribute('role', 'link');
		this._send.addEventListener('click', () => {
			if (this._url) { map.fire('whatsapplocation', {latlng: map.getCenter().wrap(), url: this._url}); }
		});

		const row = document.createElement('div');
		if (this.options.locate && navigator.geolocation) {
			this._locate = document.createElement('button');
			this._locate.type = 'button';
			this._locate.textContent = this._texts.locate;
			this._locate.addEventListener('click', () => {
				this._say(this._texts.searching);
				map.locate({setView: true, maxZoom: Math.max(minZoom, 17), enableHighAccuracy: true, timeout: 15000});
			});
			row.append(this._locate);
		}
		row.append(this._send);
		panel.append(this._hint, row);

		this._pin = document.createElement('div');
		this._pin.className = 'leaflet-whatsapp-location-pin';
		this._pin.innerHTML = PIN;
		map.getContainer().append(this._pin);

		L.DomEvent.disableClickPropagation(panel);
		L.DomEvent.disableScrollPropagation(panel);

		map.on('moveend zoomend resize', this._update, this);
		map.on('locationerror', this._notFound, this);
		map.whenReady(this._update, this);
		return panel;
	}

	onRemove(map) {
		map.off('moveend zoomend resize', this._update, this);
		map.off('locationerror', this._notFound, this);
		this._pin.remove();
	}

	/** The WhatsApp link for the place under the pin, or `null` while the map is too far away to be exact. */
	getUrl() {
		return this._url ?? null;
	}

	_update() {
		const map = this._map;
		if (!map) { return; }
		const near = map.getZoom() >= this.options.minZoom;
		this._url = near ? whatsappLocationUrl(map.getCenter(), {
			phone: this.options.phone,
			message: this.options.message ?? this._texts.message,
			placeLink: this.options.placeLink,
			zoom: map.getZoom()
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

	_notFound() {
		this._say(this._texts.failed);
	}

	_say(text) {
		if (this._hint.textContent !== text) { this._hint.textContent = text; }
	}
}

// Leaflet 1.x keeps the defaults on the prototype, and without a copy of its own every L.Control would get ours.
if (L.version.startsWith('1.')) {
	WhatsAppLocation.prototype.options = Object.create(L.Control.prototype.options);
}

WhatsAppLocation.mergeOptions({
	position: 'bottomleft',
	/** Your WhatsApp number with the country code. Required. */
	phone: '',
	/** The words before the link. `{link}`, `{lat}` and `{lng}` are filled in. By default a short sentence in the language of the panel. */
	message: undefined,
	/** `ar`, `en` or `fr`. */
	language: 'en',
	/** Other words for the panel: `hint`, `closer`, `locate`, `send`, `searching`, `failed`. */
	texts: {},
	/** Which map opens on the other side: `google`, `osm`, or a function that gets `{lat, lng, zoom}` and returns a link. */
	placeLink: 'google',
	/** The send button waits until the map is at least this close. */
	minZoom: 15,
	/** Show the "My location" button. */
	locate: true
});

L.WhatsAppLocation = WhatsAppLocation;
L.whatsappLocationUrl = whatsappLocationUrl;
}(window.L));
