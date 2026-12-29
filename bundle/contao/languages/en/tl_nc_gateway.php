<?php

declare(strict_types=1);

$GLOBALS['TL_LANG']['tl_nc_gateway']['type']['whatsapp'] = 'WhatsApp';
$GLOBALS['TL_LANG']['tl_nc_gateway']['whatsapp_limits_legend'] = 'Limits';
$GLOBALS['TL_LANG']['tl_nc_gateway']['whatsapp_provider'] = ['Send through', 'Straight to Meta with your own app, or through a WhatsApp number that is connected to ArabyBot.'];
$GLOBALS['TL_LANG']['tl_nc_gateway']['whatsapp_providers'] = ['meta' => 'Meta (WhatsApp Cloud API)', 'arabybot' => 'ArabyBot'];
$GLOBALS['TL_LANG']['tl_nc_gateway']['whatsapp_phone_number_id'] = ['Phone number ID', 'The long number that Meta shows under WhatsApp > API Setup. It is not the phone number itself.'];
$GLOBALS['TL_LANG']['tl_nc_gateway']['whatsapp_token'] = ['Access token', 'For Meta: the token of a system user with the permission whatsapp_business_messaging. For ArabyBot: a send key from Developer tools. Leave it empty to read it from WHATSAPP_ACCESS_TOKEN in .env.local.'];
$GLOBALS['TL_LANG']['tl_nc_gateway']['whatsapp_country'] = ['Country code for local numbers', 'A number that starts with one zero gets this code, such as 49. Leave it empty to accept only numbers with their country code.'];
$GLOBALS['TL_LANG']['tl_nc_gateway']['whatsapp_per_number'] = ['Messages to one number in a day', 'Counts for numbers that come from a token, such as a form field. 0 switches the limit off.'];
$GLOBALS['TL_LANG']['tl_nc_gateway']['whatsapp_per_hour'] = ['Messages in one hour', 'For everything this gateway sends. 0 switches the limit off.'];
