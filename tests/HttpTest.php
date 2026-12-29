<?php

declare(strict_types=1);

namespace ArabyBot\LaravelWhatsAppOtp\Tests;

use ArabyBot\LaravelWhatsAppOtp\Facades\WhatsAppOtp;
use ArabyBot\LaravelWhatsAppOtp\OtpRefused;
use Illuminate\Support\Facades\Exceptions;

/** The same calls over real HTTP, to a server that stands in for the API and checks the signature. */
final class HttpTest extends TestCase
{
    public function testSignedCalls(): void
    {
        Exceptions::fake();
        $server = proc_open([PHP_BINARY, '-S', '127.0.0.1:8098', __DIR__ . '/fake-api.php'], [1 => ['file', '/dev/null', 'w'], 2 => ['file', '/dev/null', 'w']], $pipes);
        self::assertIsResource($server);
        for ($i = 0; $i < 100 && @fsockopen('127.0.0.1', 8098) === false; $i++) {
            usleep(50_000);
        }
        try {
            config(['arabybot.base_url' => 'http://127.0.0.1:8098', 'arabybot.otp_public_key' => 'ab_otp_test', 'arabybot.otp_secret' => 'sk_otp_test']);
            $sent = WhatsAppOtp::send('0100 123 4567', 'ar');
            self::assertSame('r-+201001234567-ar', $sent->id);
            try {
                WhatsAppOtp::check($sent, '000000');
                self::fail('A wrong code was accepted.');
            } catch (OtpRefused $e) {
                self::assertSame('wrong', $e->reason);
                self::assertSame(4, $e->attemptsRemaining);
            }
            self::assertSame('+201001234567', WhatsAppOtp::check($sent, '482913'));
            Exceptions::assertNothingReported();

            // A wrong key is your fault and not the person's: a polite sentence for them, the fault for your log.
            app()->forgetInstance(\ArabyBot\ArabyBot::class);
            config(['arabybot.otp_secret' => 'sk_otp_wrong']);
            try {
                WhatsAppOtp::send('0100 123 4567');
                self::fail('A wrong key was accepted.');
            } catch (OtpRefused $e) {
                self::assertSame('not_sent', $e->reason);
            }
            Exceptions::assertReportedCount(1);
        } finally {
            proc_terminate($server);
            proc_close($server);
        }
    }
}
