<?php

declare(strict_types=1);

$GLOBALS['TL_LANG']['tl_nc_gateway']['type']['whatsapp'] = 'WhatsApp';
$GLOBALS['TL_LANG']['tl_nc_gateway']['whatsapp_limits_legend'] = 'Limites';
$GLOBALS['TL_LANG']['tl_nc_gateway']['whatsapp_provider'] = ['Envoyer par', 'Avec votre application Meta, ou un numéro relié à ArabyBot.'];
$GLOBALS['TL_LANG']['tl_nc_gateway']['whatsapp_providers'] = ['meta' => 'Meta (WhatsApp Cloud API)', 'arabybot' => 'ArabyBot'];
$GLOBALS['TL_LANG']['tl_nc_gateway']['whatsapp_phone_number_id'] = ['Identifiant du numéro', 'Le long identifiant dans WhatsApp > Configuration de l\'API, pas le numéro.'];
$GLOBALS['TL_LANG']['tl_nc_gateway']['whatsapp_token'] = ['Jeton d\'accès', 'Pour Meta : le jeton d\'un utilisateur système qui a l\'autorisation whatsapp_business_messaging. Pour ArabyBot : une clé d\'envoi créée dans les outils pour développeurs. Laissez le champ vide pour lire WHATSAPP_ACCESS_TOKEN dans .env.local.'];
$GLOBALS['TL_LANG']['tl_nc_gateway']['whatsapp_country'] = ['Indicatif des numéros locaux', 'Ajouté aux numéros qui commencent par un zéro, par exemple 33. Facultatif.'];
$GLOBALS['TL_LANG']['tl_nc_gateway']['whatsapp_per_number'] = ['Messages par numéro et par jour', 'Pour les numéros issus d\'un jeton, comme un champ de formulaire. 0 : sans limite.'];
$GLOBALS['TL_LANG']['tl_nc_gateway']['whatsapp_per_hour'] = ['Messages par heure', 'Pour tout ce que cette passerelle envoie. 0 : sans limite.'];
