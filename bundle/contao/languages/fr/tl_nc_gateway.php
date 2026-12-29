<?php

declare(strict_types=1);

$GLOBALS['TL_LANG']['tl_nc_gateway']['type']['whatsapp'] = 'WhatsApp';
$GLOBALS['TL_LANG']['tl_nc_gateway']['whatsapp_limits_legend'] = 'Limites';
$GLOBALS['TL_LANG']['tl_nc_gateway']['whatsapp_provider'] = ['Envoyer par', 'Directement par Meta avec votre propre application, ou par un numéro WhatsApp relié à ArabyBot.'];
$GLOBALS['TL_LANG']['tl_nc_gateway']['whatsapp_providers'] = ['meta' => 'Meta (WhatsApp Cloud API)', 'arabybot' => 'ArabyBot'];
$GLOBALS['TL_LANG']['tl_nc_gateway']['whatsapp_phone_number_id'] = ['Identifiant du numéro', 'Le long nombre que Meta affiche dans WhatsApp > Configuration de l\'API. Ce n\'est pas le numéro de téléphone.'];
$GLOBALS['TL_LANG']['tl_nc_gateway']['whatsapp_token'] = ['Jeton d\'accès', 'Pour Meta : le jeton d\'un utilisateur système qui a l\'autorisation whatsapp_business_messaging. Pour ArabyBot : une clé d\'envoi créée dans les outils pour développeurs. Laissez le champ vide pour lire WHATSAPP_ACCESS_TOKEN dans .env.local.'];
$GLOBALS['TL_LANG']['tl_nc_gateway']['whatsapp_country'] = ['Indicatif des numéros locaux', 'Un numéro qui commence par un seul zéro reçoit cet indicatif, par exemple 33. Laissez le champ vide pour n\'accepter que les numéros avec leur indicatif.'];
$GLOBALS['TL_LANG']['tl_nc_gateway']['whatsapp_per_number'] = ['Messages par numéro et par jour', 'Vaut pour les numéros qui viennent d\'un jeton, comme un champ de formulaire. 0 supprime la limite.'];
$GLOBALS['TL_LANG']['tl_nc_gateway']['whatsapp_per_hour'] = ['Messages par heure', 'Vaut pour tout ce que cette passerelle envoie. 0 supprime la limite.'];
