<?php

declare(strict_types=1);

namespace ArabyBot\Yii2\Tests;

use ArabyBot\Yii2\WebhookFilter;
use yii\web\Controller;

class HooksController extends Controller
{
    public const SECRET = 'whsec_test';

    /** @var array<string, mixed> */
    public static array $filter = [];

    public function behaviors(): array
    {
        return [
            'signed' => ['class' => WebhookFilter::class, 'only' => ['orders'], 'secret' => self::SECRET] + self::$filter,
        ];
    }

    public function actionOrders(): mixed
    {
        return $this->request->post();
    }

    /** An ordinary form of the same controller. */
    public function actionForm(): string
    {
        return 'saved';
    }
}
