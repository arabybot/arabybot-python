<?php

declare(strict_types=1);

namespace ArabyBot\Yii2\Tests;

use ArabyBot\Yii2\LogTarget;
use PHPUnit\Framework\Attributes\DataProvider;
use RuntimeException;
use Yii;
use yii\base\InvalidConfigException;
use yii\log\FileTarget;
use yii\log\Logger;
use yii\log\LogRuntimeException;
use yii\web\NotFoundHttpException;

final class LogTargetTest extends TestCase
{
    /**
     * @param array<string, mixed> $options
     */
    private function target(array $options = []): LogTarget
    {
        return new LogTarget($options + ['to' => ['966501234567'], 'template' => 'server_error']);
    }

    private function log(LogTarget $target, mixed $text, int $level = Logger::LEVEL_ERROR, string $category = 'application'): void
    {
        $target->collect([[$text, $level, $category, microtime(true), [], 0]], true);
    }

    /**
     * @return list<array<int, string>>
     */
    private function values(): array
    {
        /** @var list<array<int, string>> */
        return array_map(static fn (array $request): mixed => $request['body']['variables'], $this->sent());
    }

    public function testAnErrorIsReportedInOneLine(): void
    {
        $this->log($this->target(['language' => 'en']), "Payment  refused\nThe SQL being executed was: SELECT 1");

        self::assertEquals(
            ['to' => '966501234567', 'template' => 'server_error', 'language' => 'en', 'variables' => ['Nile Shop', 'Payment refused', '0']],
            $this->sent()[0]['body'],
        );
    }

    public function testExceptionsLongTextsAndEmptyOnes(): void
    {
        $target = $this->target(['limit' => 10]);
        $this->log($target, new RuntimeException("تعذر الاتصال\nat line 3"));
        $this->log($target, str_repeat('ب', 500));
        $this->log($target, '', category: 'app\jobs\Mail');
        $this->log($target, ['order' => 7]);

        $told = array_column($this->values(), 1);
        self::assertSame('RuntimeException: تعذر الاتصال', $told[0]);
        self::assertSame(200, mb_strlen($told[1]));
        self::assertSame('app\jobs\Mail', $told[2]);
        self::assertStringContainsString("'order' => 7", $told[3]);
    }

    public function testOnlyErrorsAndNotTheOnesOfRobots(): void
    {
        $target = $this->target();
        $this->log($target, 'slow query', Logger::LEVEL_WARNING);
        $this->log($target, new NotFoundHttpException('Page not found.'), category: 'yii\web\HttpException:404');

        self::assertSame([], $this->sent());
    }

    public function testTheSameErrorIsReportedOnce(): void
    {
        $target = $this->target();
        for ($order = 1; $order <= 50; $order++) {
            $this->log($target, "Order $order was not saved");
        }
        $this->log($target, 'The disk is full');

        self::assertSame([['Nile Shop', 'Order 1 was not saved', '0'], ['Nile Shop', 'The disk is full', '49']], $this->values());
    }

    public function testTheLimitAndTheNextPeriod(): void
    {
        $target = $this->target(['limit' => 2, 'period' => 60, 'to' => ['966501234567', '201001234567']]);
        foreach (['a', 'b', 'c', 'd'] as $error) {
            $this->log($target, $error);
        }
        self::assertCount(4, $this->sent(), 'two errors, each to two numbers');

        $file = self::$folder . '/whatsapp-log.json';
        $state = json_decode((string) file_get_contents($file), true);
        self::assertIsArray($state);
        self::assertSame(2, $state['held']);
        $state['told'] = array_map(static fn (int $at): int => $at - 61, $state['told']);
        file_put_contents($file, json_encode($state));
        $this->log($target, 'c');

        self::assertSame(['Nile Shop', 'c', '2'], $this->values()[4]);
    }

    public function testYourOwnValues(): void
    {
        $this->log($this->target(['variables' => static fn (string $error, int $more, array $message): array => [$message[2], $error]]), 'Refused', category: 'payment');

        self::assertSame([['payment', 'Refused']], $this->values());
    }

    public function testARefusalIsWrittenToTheOtherTargetsAndDoesNotRepeat(): void
    {
        $this->answer(409, ['success' => false, 'error_code' => 'TEMPLATE_NOT_APPROVED', 'message_en' => 'Still in review.']);
        Yii::$app->set('log', ['class' => 'yii\log\Dispatcher', 'targets' => [
            ['class' => LogTarget::class, 'to' => ['966501234567'], 'template' => 'server_error'],
            ['class' => FileTarget::class, 'logFile' => self::$folder . '/app.log', 'logVars' => []],
        ]]);
        Yii::$app->getLog();
        Yii::error('The first');
        Yii::getLogger()->flush(true);
        Yii::error('The first');
        Yii::getLogger()->flush(true);

        self::assertCount(1, $this->sent());
        self::assertStringContainsString('TEMPLATE_NOT_APPROVED: Still in review.', (string) file_get_contents(self::$folder . '/app.log'));
    }

    public function testWithoutItsFileNothingIsSent(): void
    {
        $target = $this->target(['stateFile' => self::$folder . '/no/such/folder.json']);
        try {
            $this->log($target, 'an error');
            self::fail('Nothing was thrown.');
        } catch (LogRuntimeException $e) {
            self::assertStringContainsString('cannot be written', $e->getMessage());
        }
        self::assertSame([], $this->sent());
    }

    public function testAMistakeInTheConfigurationIsNamed(): void
    {
        $this->expectException(InvalidConfigException::class);
        new LogTarget(['template' => 'server_error']);
    }

    #[DataProvider('storms')]
    public function testAStormOfProcesses(string $kind, int $messages): void
    {
        $processes = [];
        for ($i = 0; $i < 12; $i++) {
            $process = proc_open([PHP_BINARY, __DIR__ . '/storm.php', self::$folder, (string) $i, $kind], [1 => ['file', '/dev/null', 'w'], 2 => ['pipe', 'w']], $pipes);
            self::assertIsResource($process);
            $processes[] = [$process, $pipes[2]];
        }
        foreach ($processes as [$process, $errors]) {
            self::assertSame('', stream_get_contents($errors));
            self::assertSame(0, proc_close($process));
        }

        self::assertCount($messages, $this->sent());
        $state = json_decode((string) file_get_contents(self::$folder . '/whatsapp-log.json'), true);
        self::assertIsArray($state);
        $counted = $messages + $state['held'] + array_sum(array_map('intval', array_column($this->values(), 2)));
        self::assertSame(12 * 20, $counted, 'every error was reported or counted');
    }

    /**
     * @return array<string, array{string, int}>
     */
    public static function storms(): array
    {
        return ['240 times the same error' => ['same', 1], '240 different errors' => ['different', 3]];
    }
}
