# Copyright (c) 2026, ArabyBot <support@arabybot.com>
# GNU General Public License v3.0+ (see LICENSE or https://www.gnu.org/licenses/gpl-3.0.txt)
# SPDX-License-Identifier: GPL-3.0-or-later

"""check.py <file of the stand-in> <headline> <details>: both phones got exactly this message, and once."""

from __future__ import annotations

import json
import sys

with open(sys.argv[1], encoding="utf-8") as handle:
    calls = [json.loads(line) for line in handle]

found = [(call["answered"], call["to"], call["variables"]) for call in calls]
expected = [(200, phone, sys.argv[2:4]) for phone in ("201001234567", "966501234567")]
if found != expected or len({call["reference"] for call in calls}) != 2:
    sys.exit(f"expected {expected}\nfound    {found}")
