<?php

/* One of many PHP processes that fail at the same moment: storm.php <runtime folder> <its number> <same|different> */

declare(strict_types=1);

use ArabyBot\Yii2\LogTarget;
use ArabyBot\Yii2\Tests\TestCase;

require __DIR__ . '/bootstrap.php';

[, $folder, $number, $kind] = $argv;
$app = TestCase::application($folder, ['log' => [
    'targets' => [['class' => LogTarget::class, 'to' => ['966501234567'], 'template' => 'server_error', 'logVars' => []]],
]]);
$app->getLog();
for ($i = 0; $i < 20; $i++) {
    Yii::error($kind === 'same' ? "Order $i: the payment service does not answer" : 'Failure ' . chr(65 + (int) $number) . chr(65 + $i));
    Yii::getLogger()->flush(true);
}
