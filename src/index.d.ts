import type {ControlPosition, IControl, LngLat, Map} from 'maplibre-gl';

export interface Place {
	lat: number;
	lng: number;
	/** As web maps count it, one more than MapLibre's own zoom. */
	zoom: number;
}

export type PlaceLink = 'google' | 'osm' | ((place: Place) => string);

export interface WhatsAppLocationOptions {
	/** Your WhatsApp number with the country code. */
	phone: string;
	/** The words around the link. `{link}`, `{lat}` and `{lng}` are filled in. */
	message?: string;
	language?: 'ar' | 'en' | 'fr';
	texts?: Partial<Record<'hint' | 'closer' | 'locate' | 'send' | 'searching' | 'failed' | 'message', string>>;
	placeLink?: PlaceLink;
	/** The send button waits until the map is at least this close. Default 14. */
	minZoom?: number;
	/** Show the "My location" button. Default true. */
	locate?: boolean;
}

export class WhatsAppLocation implements IControl {
	constructor(options: WhatsAppLocationOptions);
	onAdd(map: Map): HTMLElement;
	onRemove(): void;
	getDefaultPosition(): ControlPosition;
	/** The WhatsApp link for the place under the pin, or null while the map is too far away. */
	getUrl(): string | null;
}

export function whatsappLocationUrl(
	lngLat: {lat: number; lng: number},
	options: {phone: string; message?: string; placeLink?: PlaceLink; zoom?: number}
): string;

/** Write the names on the map in one language, and in the local language where there is no such name. */
export function setLabelLanguage(map: Map, language: string): void;

/** Fired by the map as `whatsapplocation` when the visitor presses send. */
export interface WhatsAppLocationEvent {
	lngLat: LngLat;
	url: string;
}
