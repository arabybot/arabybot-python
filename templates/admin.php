<?php
/**
 * SPDX-FileCopyrightText: 2026 ArabyBot
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * @var \OCP\IL10N $l
 * @var array{hasKey: bool, from: string, template: string, language: string, groups: string, messagesADay: int} $_
 */
$link = static fn (string $address, string $text): string => '<a class="external" target="_blank" rel="noreferrer noopener" href="' . $address . '">' . \OCP\Util::sanitizeHTML($text) . '</a>';
?>
<form id="nw-admin" class="section nw">
	<h2><?php p($l->t('WhatsApp')); ?></h2>
	<p class="settings-hint"><?php print_unescaped(str_replace('{arabybot}', $link('https://arabybot.com/integrations/nextcloud', 'ArabyBot'), \OCP\Util::sanitizeHTML($l->t('Messages go out from your own business number, over the official WhatsApp Business API, through {arabybot}.')))); ?></p>
	<div class="nw-field">
		<label for="nw-key"><?php p($l->t('Send key')); ?></label>
		<input id="nw-key" name="key" type="password" autocomplete="off" spellcheck="false" placeholder="<?php p($_['hasKey'] ? $l->t('Saved. Write a new one to replace it') : 'abk_…'); ?>">
		<em><?php p($l->t('From Developer tools in ArabyBot. It is kept encrypted and never shown again.')); ?></em>
	</div>
	<div class="nw-field">
		<label for="nw-template"><?php p($l->t('Template')); ?></label>
		<input id="nw-template" name="template" type="text" dir="ltr" value="<?php p($_['template']); ?>">
		<em><?php p($l->t('A template that Meta approved, with two variables: what happened, then the details and the link.')); ?></em>
	</div>
	<div class="nw-field">
		<label for="nw-language"><?php p($l->t('Language code of the template')); ?></label>
		<input id="nw-language" name="language" type="text" dir="ltr" class="nw-short" value="<?php p($_['language']); ?>">
	</div>
	<div class="nw-field">
		<label for="nw-from"><?php p($l->t('Sending number')); ?></label>
		<input id="nw-from" name="from" type="tel" dir="ltr" value="<?php p($_['from'] === '' ? '' : '+' . $_['from']); ?>">
		<em><?php p($l->t('Only when your ArabyBot account has more than one.')); ?></em>
	</div>
	<div class="nw-field">
		<label for="nw-groups"><?php p($l->t('Groups that may use WhatsApp')); ?></label>
		<input id="nw-groups" name="groups" type="text" value="<?php p($_['groups']); ?>">
		<em><?php p($l->t('Separate them with commas. Leave it empty for everybody.')); ?></em>
	</div>
	<div class="nw-field">
		<label for="nw-most"><?php p($l->t('Most messages a day for one person')); ?></label>
		<input id="nw-most" name="messagesADay" type="number" class="nw-short" min="1" max="1000" value="<?php p((string)$_['messagesADay']); ?>">
		<em><?php p($l->t('Meta charges your account for each message, by the country of the number.')); ?></em>
	</div>
	<div class="nw-buttons">
		<button type="submit" class="primary"><?php p($l->t('Save and check')); ?></button>
		<button type="button" id="nw-test"><?php p($l->t('Send a test to my number')); ?></button>
	</div>
	<p class="nw-answer" role="status"></p>
</form>
