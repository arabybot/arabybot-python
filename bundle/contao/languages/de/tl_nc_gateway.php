<?php

declare(strict_types=1);

$GLOBALS['TL_LANG']['tl_nc_gateway']['type']['whatsapp'] = 'WhatsApp';
$GLOBALS['TL_LANG']['tl_nc_gateway']['whatsapp_limits_legend'] = 'Obergrenzen';
$GLOBALS['TL_LANG']['tl_nc_gateway']['whatsapp_provider'] = ['Versand über', 'Direkt über Meta mit einer eigenen App oder über eine WhatsApp-Nummer, die mit ArabyBot verbunden ist.'];
$GLOBALS['TL_LANG']['tl_nc_gateway']['whatsapp_providers'] = ['meta' => 'Meta (WhatsApp Cloud API)', 'arabybot' => 'ArabyBot'];
$GLOBALS['TL_LANG']['tl_nc_gateway']['whatsapp_phone_number_id'] = ['Telefonnummer-ID', 'Die lange Zahl, die Meta unter WhatsApp > API-Einrichtung anzeigt. Sie ist nicht die Telefonnummer selbst.'];
$GLOBALS['TL_LANG']['tl_nc_gateway']['whatsapp_token'] = ['Zugriffstoken', 'Für Meta: das Token eines Systembenutzers mit der Berechtigung whatsapp_business_messaging. Für ArabyBot: ein Sendeschlüssel aus den Entwicklerwerkzeugen. Bleibt das Feld leer, wird WHATSAPP_ACCESS_TOKEN aus der Datei .env.local gelesen.'];
$GLOBALS['TL_LANG']['tl_nc_gateway']['whatsapp_country'] = ['Landesvorwahl für nationale Nummern', 'Nummern, die mit einer einzelnen Null beginnen, erhalten diese Vorwahl, zum Beispiel 49. Bleibt das Feld leer, werden nur Nummern mit Landesvorwahl angenommen.'];
$GLOBALS['TL_LANG']['tl_nc_gateway']['whatsapp_per_number'] = ['Nachrichten pro Nummer und Tag', 'Gilt für Nummern, die aus einem Token stammen, etwa aus einem Formularfeld. 0 schaltet die Grenze ab.'];
$GLOBALS['TL_LANG']['tl_nc_gateway']['whatsapp_per_hour'] = ['Nachrichten pro Stunde', 'Gilt für alles, was dieses Gateway versendet. 0 schaltet die Grenze ab.'];
