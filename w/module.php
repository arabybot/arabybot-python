<?php

/**
 * WhatsApp for webtrees
 * Copyright (C) 2026 ArabyBot
 *
 * This program is free software: you can redistribute it and/or modify it under the terms of the GNU General Public
 * License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later
 * version. It is distributed WITHOUT ANY WARRANTY. See the LICENSE file for the whole text.
 */

declare(strict_types=1);

use ArabyBot\Webtrees\WhatsApp\WhatsAppModule;

require_once __DIR__ . '/src/PhoneBook.php';
require_once __DIR__ . '/src/PhoneNumberWithWhatsApp.php';
require_once __DIR__ . '/src/WhatsAppModule.php';

return new WhatsAppModule();
