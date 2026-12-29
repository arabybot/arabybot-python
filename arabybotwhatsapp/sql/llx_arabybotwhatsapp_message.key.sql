-- Copyright (C) 2026 ArabyBot <support@arabybot.com>
--
-- This program is free software: you can redistribute it and/or modify it under the terms of the GNU General Public
-- License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later
-- version. It is distributed WITHOUT ANY WARRANTY. See the GNU General Public License for more details.

ALTER TABLE llx_arabybotwhatsapp_message ADD UNIQUE INDEX uk_arabybotwhatsapp_message_reference (reference, entity);
ALTER TABLE llx_arabybotwhatsapp_message ADD INDEX idx_arabybotwhatsapp_message_status (status);
