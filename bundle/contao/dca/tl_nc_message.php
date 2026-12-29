<?php

declare(strict_types=1);

use ArabyBot\ContaoWhatsapp\Gateway\WhatsappGateway;

$GLOBALS['TL_DCA']['tl_nc_message']['palettes'][WhatsappGateway::NAME] =
    '{title_legend},title,gateway;{languages_legend},languages;{publish_legend},published,start,stop';
