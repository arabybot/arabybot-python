<?php
/**
 * SPDX-FileCopyrightText: 2026 ArabyBot
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * @var \OCP\IL10N $l
 * @var array{ready: bool, phone: string, waiting: string, suggested: string, sources: array<string, string>, off: string[], messagesADay: int} $_
 */
$phone = $_['waiting'] ?: $_['phone'];
?>
<div id="nw-personal" class="section nw">
	<h2><?php p($l->t('WhatsApp')); ?></h2>
<?php if (!$_['ready']): ?>
	<p class="settings-hint"><?php p($l->t('The administrator has not connected WhatsApp yet.')); ?></p>
<?php else: ?>
	<p class="settings-hint"><?php p($l->t('Get your notifications on WhatsApp too. Nothing is sent while your status is "Do not disturb".')); ?></p>
	<form id="nw-number">
		<div class="nw-field">
			<label for="nw-phone"><?php p($l->t('Your WhatsApp number')); ?></label>
			<div class="nw-row">
				<input id="nw-phone" name="phone" type="tel" dir="ltr" autocomplete="tel" placeholder="+20 100 123 4567" value="<?php p($phone === '' ? $_['suggested'] : '+' . $phone); ?>">
				<button type="submit" class="primary"><?php p($phone === '' ? $l->t('Confirm it') : $l->t('Change')); ?></button>
	<?php if ($phone !== ''): ?>
				<button type="button" id="nw-forget"><?php p($l->t('Delete')); ?></button>
	<?php endif; ?>
			</div>
	<?php if ($_['waiting'] !== ''): ?>
			<em class="nw-state"><?php p($l->t('Waiting for you to open the link that was sent to +%s.', [$_['waiting']])); ?></em>
	<?php elseif ($_['phone'] !== ''): ?>
			<em class="nw-state nw-good"><?php p($l->t('Confirmed. Up to %s messages a day.', [$_['messagesADay']])); ?></em>
	<?php else: ?>
			<em><?php p($l->t('A message with a link goes to it first, to be sure that it is yours.')); ?></em>
	<?php endif; ?>
		</div>
		<p class="nw-answer" role="status"></p>
	</form>
	<?php if ($_['phone'] !== ''): ?>
	<form id="nw-sources">
		<fieldset>
			<legend><?php p($l->t('Send me the notifications of')); ?></legend>
			<div class="nw-sources">
		<?php foreach ($_['sources'] as $id => $name): ?>
				<label><input type="checkbox" name="on" value="<?php p($id); ?>"<?php p(in_array($id, $_['off'], true) ? '' : ' checked'); ?>> <?php p($name); ?></label>
		<?php endforeach; ?>
			</div>
		</fieldset>
		<p class="nw-answer" role="status"></p>
	</form>
	<?php endif; ?>
<?php endif; ?>
</div>
