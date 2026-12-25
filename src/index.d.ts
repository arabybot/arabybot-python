import type {Control, ControlOptions, LatLng} from 'leaflet';

export interface Place {
	lat: number;
	lng: number;
	zoom: number;
}

export type PlaceLink = 'google' | 'osm' | ((place: Place) => string);

export interface WhatsAppLocationOptions extends ControlOptions {
	/** Your WhatsApp number with the country code. */
	phone: string;
	/** The words before the link. `{link}`, `{lat}` and `{lng}` are filled in. */
	message?: string;
	language?: 'ar' | 'en' | 'fr';
	texts?: Partial<Record<'hint' | 'closer' | 'locate' | 'send' | 'searching' | 'failed' | 'message', string>>;
	placeLink?: PlaceLink;
	/** The send button waits until the map is at least this close. Default 15. */
	minZoom?: number;
	/** Show the "My location" button. Default true. */
	locate?: boolean;
}

export class WhatsAppLocation extends Control {
	constructor(options: WhatsAppLocationOptions);
	/** The WhatsApp link for the place under the pin, or null while the map is too far away. */
	getUrl(): string | null;
}

export function whatsappLocationUrl(
	latlng: {lat: number; lng: number},
	options: {phone: string; message?: string; placeLink?: PlaceLink; zoom?: number}
): string;

export interface WhatsAppLocationEvent {
	latlng: LatLng;
	url: string;
}
