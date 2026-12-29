<?php

declare(strict_types=1);

use ArabyBot\ContaoWhatsapp\Gateway\WhatsappGateway;
use Terminal42\NotificationCenterBundle\Token\TokenContext;

$GLOBALS['TL_DCA']['tl_nc_language']['palettes'][WhatsappGateway::NAME] =
    '{general_legend},language,fallback;{meta_legend},whatsapp_to;{content_legend},whatsapp_template,whatsapp_language,whatsapp_variables';

$GLOBALS['TL_DCA']['tl_nc_language']['fields'] += [
    'whatsapp_to' => [
        'search' => true,
        'inputType' => 'text',
        'eval' => ['mandatory' => true, 'maxlength' => 255, 'decodeEntities' => true, 'tl_class' => 'long clr'],
        'nc_context' => TokenContext::Text,
        'sql' => ['type' => 'string', 'length' => 255, 'default' => ''],
    ],
    'whatsapp_template' => [
        'search' => true,
        'inputType' => 'text',
        // Meta takes small Latin letters, digits and underscores in a template's name.
        'eval' => ['mandatory' => true, 'maxlength' => 255, 'rgxp' => 'custom', 'customRgxp' => '/^[a-z0-9_]+$/', 'errorMsg' => &$GLOBALS['TL_LANG']['tl_nc_language']['whatsapp_template_error'], 'tl_class' => 'w50'],
        'sql' => ['type' => 'string', 'length' => 255, 'default' => ''],
    ],
    'whatsapp_language' => [
        'inputType' => 'text',
        'eval' => ['mandatory' => true, 'maxlength' => 16, 'rgxp' => 'custom', 'customRgxp' => '/^[a-z]{2,3}(_[A-Z]{2,4})?$/', 'errorMsg' => &$GLOBALS['TL_LANG']['tl_nc_language']['whatsapp_language_error'], 'tl_class' => 'w50'],
        'sql' => ['type' => 'string', 'length' => 16, 'default' => ''],
    ],
    'whatsapp_variables' => [
        'search' => true,
        'inputType' => 'textarea',
        'eval' => ['decodeEntities' => true, 'style' => 'height:120px', 'tl_class' => 'clr'],
        'nc_context' => TokenContext::Text,
        'sql' => ['type' => 'text', 'default' => null, 'notnull' => false],
    ],
];
