<?php

/**
 * Lineage name (nasab) for webtrees
 * Copyright (C) 2026 ArabyHost
 *
 * This program is free software: you can redistribute it and/or modify it under the terms of the GNU General Public
 * License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later
 * version. It is distributed WITHOUT ANY WARRANTY. See the LICENSE file for the whole text.
 */

declare(strict_types=1);

use ArabyHost\Webtrees\Nasab\NasabModule;

require_once __DIR__ . '/src/Lineage.php';
require_once __DIR__ . '/src/NasabModule.php';

return new NasabModule();
