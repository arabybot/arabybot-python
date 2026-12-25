import {Map} from 'maplibre-gl';
import {setLabelLanguage, WhatsAppLocation, whatsappLocationUrl} from 'maplibre-whatsapp-location';

const map = new Map({container: 'map', style: 'https://tiles.openfreemap.org/styles/bright'});
const control = new WhatsAppLocation({phone: '201001234567', language: 'ar', placeLink: ({lat, lng, zoom}) => `geo:${lat},${lng}?z=${zoom}`});
map.addControl(control);
setLabelLanguage(map, 'ar');
const now: string | null = control.getUrl();
const branch: string = whatsappLocationUrl({lat: 30.0444, lng: 31.2357}, {phone: '201001234567'});
export {branch, now};
