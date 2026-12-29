<?php

declare(strict_types=1);

$GLOBALS['TL_LANG']['tl_nc_gateway']['type']['whatsapp'] = 'WhatsApp';
$GLOBALS['TL_LANG']['tl_nc_gateway']['whatsapp_limits_legend'] = 'Obergrenzen';
$GLOBALS['TL_LANG']['tl_nc_gateway']['whatsapp_provider'] = ['Versand über', 'Mit eigener Meta-App oder einer mit ArabyBot verbundenen Nummer.'];
$GLOBALS['TL_LANG']['tl_nc_gateway']['whatsapp_providers'] = ['meta' => 'Meta (WhatsApp Cloud API)', 'arabybot' => 'ArabyBot'];
$GLOBALS['TL_LANG']['tl_nc_gateway']['whatsapp_phone_number_id'] = ['Telefonnummer-ID', 'Die lange ID unter WhatsApp > API-Einrichtung, nicht die Telefonnummer.'];
$GLOBALS['TL_LANG']['tl_nc_gateway']['whatsapp_token'] = ['Zugriffstoken', 'Für Meta: das Token eines Systembenutzers mit der Berechtigung whatsapp_business_messaging. Für ArabyBot: ein Sendeschlüssel aus den Entwicklerwerkzeugen. Bleibt das Feld leer, wird WHATSAPP_ACCESS_TOKEN aus der Datei .env.local gelesen.'];
$GLOBALS['TL_LANG']['tl_nc_gateway']['whatsapp_country'] = ['Landesvorwahl für nationale Nummern', 'Für Nummern, die mit einer Null beginnen, zum Beispiel 49. Freiwillig.'];
$GLOBALS['TL_LANG']['tl_nc_gateway']['whatsapp_per_number'] = ['Nachrichten pro Nummer und Tag', 'Für Nummern aus einem Token, etwa einem Formularfeld. 0 ist unbegrenzt.'];
$GLOBALS['TL_LANG']['tl_nc_gateway']['whatsapp_per_hour'] = ['Nachrichten pro Stunde', 'Für alles, was dieses Gateway versendet. 0 ist unbegrenzt.'];
