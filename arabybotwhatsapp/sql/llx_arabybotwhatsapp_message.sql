-- Copyright (C) 2026 ArabyBot <support@arabybot.com>
--
-- This program is free software: you can redistribute it and/or modify it under the terms of the GNU General Public
-- License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later
-- version. It is distributed WITHOUT ANY WARRANTY. See the GNU General Public License for more details.

CREATE TABLE llx_arabybotwhatsapp_message(
	rowid integer AUTO_INCREMENT PRIMARY KEY NOT NULL,
	entity integer DEFAULT 1 NOT NULL,
	reference varchar(90) NOT NULL,
	event varchar(40) NOT NULL,
	fk_object integer NOT NULL,
	fk_soc integer DEFAULT 0 NOT NULL,
	object_ref varchar(128) DEFAULT '' NOT NULL,
	byhand smallint DEFAULT 0 NOT NULL,
	status varchar(12) DEFAULT 'waiting' NOT NULL,
	attempts integer DEFAULT 0 NOT NULL,
	send_after datetime NOT NULL,
	api_id varchar(40) DEFAULT '' NOT NULL,
	note varchar(250) DEFAULT '' NOT NULL,
	date_creation datetime NOT NULL,
	tms timestamp DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=innodb;
