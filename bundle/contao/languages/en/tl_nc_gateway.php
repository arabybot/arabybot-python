<?php

declare(strict_types=1);

$GLOBALS['TL_LANG']['tl_nc_gateway']['type']['whatsapp'] = 'WhatsApp';
$GLOBALS['TL_LANG']['tl_nc_gateway']['whatsapp_limits_legend'] = 'Limits';
$GLOBALS['TL_LANG']['tl_nc_gateway']['whatsapp_provider'] = ['Send through', 'With your own Meta app, or a number connected to ArabyBot.'];
$GLOBALS['TL_LANG']['tl_nc_gateway']['whatsapp_providers'] = ['meta' => 'Meta (WhatsApp Cloud API)', 'arabybot' => 'ArabyBot'];
$GLOBALS['TL_LANG']['tl_nc_gateway']['whatsapp_phone_number_id'] = ['Phone number ID', 'The long ID under WhatsApp > API Setup, not the phone number.'];
$GLOBALS['TL_LANG']['tl_nc_gateway']['whatsapp_token'] = ['Access token', 'For Meta: the token of a system user with the permission whatsapp_business_messaging. For ArabyBot: a send key from Developer tools. Leave it empty to read it from WHATSAPP_ACCESS_TOKEN in .env.local.'];
$GLOBALS['TL_LANG']['tl_nc_gateway']['whatsapp_country'] = ['Country code for local numbers', 'Added to numbers that start with one zero, such as 49 for Germany. Optional.'];
$GLOBALS['TL_LANG']['tl_nc_gateway']['whatsapp_per_number'] = ['Messages to one number in a day', 'For numbers from a token, such as a form field. 0 is no limit.'];
$GLOBALS['TL_LANG']['tl_nc_gateway']['whatsapp_per_hour'] = ['Messages in one hour', 'For everything this gateway sends. 0 is no limit.'];
