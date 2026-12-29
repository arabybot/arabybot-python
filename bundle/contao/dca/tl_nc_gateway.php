<?php

declare(strict_types=1);

use ArabyBot\ContaoWhatsapp\Gateway\WhatsappGateway;

$GLOBALS['TL_DCA']['tl_nc_gateway']['palettes']['__selector__'][] = 'whatsapp_provider';

$GLOBALS['TL_DCA']['tl_nc_gateway']['palettes'][WhatsappGateway::NAME] =
    '{title_legend},title,type;{gateway_legend},whatsapp_provider,whatsapp_country,whatsapp_token;{whatsapp_limits_legend},whatsapp_per_number,whatsapp_per_hour';

// Only Meta needs the number's ID: a key made in ArabyBot belongs to one number.
$GLOBALS['TL_DCA']['tl_nc_gateway']['subpalettes']['whatsapp_provider_meta'] = 'whatsapp_phone_number_id';

$GLOBALS['TL_DCA']['tl_nc_gateway']['fields'] += [
    'whatsapp_provider' => [
        'inputType' => 'select',
        'options' => ['meta', 'arabybot'],
        'reference' => &$GLOBALS['TL_LANG']['tl_nc_gateway']['whatsapp_providers'],
        'eval' => ['mandatory' => true, 'submitOnChange' => true, 'tl_class' => 'w50'],
        'sql' => ['type' => 'string', 'length' => 16, 'default' => 'meta'],
    ],
    'whatsapp_phone_number_id' => [
        'inputType' => 'text',
        'eval' => ['mandatory' => true, 'rgxp' => 'digit', 'maxlength' => 32, 'tl_class' => 'w50'],
        'sql' => ['type' => 'string', 'length' => 32, 'default' => ''],
    ],
    'whatsapp_token' => [
        'inputType' => 'text',
        // Shown as dots, left out of the versions and of the record's details.
        'eval' => ['hideInput' => true, 'doNotShow' => true, 'versionize' => false, 'decodeEntities' => true, 'maxlength' => 1024, 'tl_class' => 'long clr'],
        'sql' => ['type' => 'text', 'default' => null, 'notnull' => false],
    ],
    'whatsapp_country' => [
        'inputType' => 'text',
        'eval' => ['rgxp' => 'natural', 'maxlength' => 4, 'tl_class' => 'w50'],
        'sql' => ['type' => 'string', 'length' => 4, 'default' => ''],
    ],
    'whatsapp_per_number' => [
        'inputType' => 'text',
        'eval' => ['rgxp' => 'natural', 'maxlength' => 5, 'tl_class' => 'w50'],
        'sql' => ['type' => 'integer', 'default' => 3, 'unsigned' => true],
    ],
    'whatsapp_per_hour' => [
        'inputType' => 'text',
        'eval' => ['rgxp' => 'natural', 'maxlength' => 5, 'tl_class' => 'w50'],
        'sql' => ['type' => 'integer', 'default' => 60, 'unsigned' => true],
    ],
];
