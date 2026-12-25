<?php
/**
 * SPDX-FileCopyrightText: 2026 ArabyBot
 * SPDX-License-Identifier: AGPL-3.0-or-later
 *
 * @var \OCP\IL10N $l
 * @var array{state: 'ask'|'done'|'gone', name: string} $_
 */
\OCP\Util::addStyle('notifications_whatsapp', 'settings');
?>
<div class="guest-box nw-confirm">
<?php if ($_['state'] === 'ask'): ?>
	<h2><?php p($l->t('Get notifications on this number?')); ?></h2>
	<p><?php p($l->t('The notifications of %s will come to the WhatsApp you opened this link from.', [$_['name']])); ?></p>
	<form method="post">
		<button type="submit" class="primary"><?php p($l->t('Yes, send them here')); ?></button>
	</form>
	<p><?php p($l->t('If you do not know this person, close the page. Nothing will be sent.')); ?></p>
<?php elseif ($_['state'] === 'done'): ?>
	<h2><?php p($l->t('Done')); ?></h2>
	<p><?php p($l->t('The next notifications of %s will come to your WhatsApp.', [$_['name']])); ?></p>
<?php else: ?>
	<h2><?php p($l->t('This link does not work any more')); ?></h2>
	<p><?php p($l->t('It was used, or a day has passed. Ask for a new one in your notification settings.')); ?></p>
<?php endif; ?>
</div>
