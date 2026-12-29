<?php

declare(strict_types=1);

namespace ArabyBot\LaravelWhatsAppOtp\Tests;

use ArabyBot\LaravelWhatsAppOtp\Facades\WhatsAppOtp;

final class ApiTest extends TestCase
{
    public function testAnAppGetsAToken(): void
    {
        $otp = WhatsAppOtp::fake();
        $id = $this->postJson('/api/login/send', ['phone' => '0100 123 4567', 'language' => 'ar'])->assertOk()->assertJson(['phone' => '+201001234567', 'expires_in' => 300])->json('request_id');
        $otp->assertSentTo('+201001234567');

        $this->postJson('/api/login/check', ['request_id' => $id, 'code' => '000000', 'language' => 'ar'])->assertStatus(422)->assertJson(['reason' => 'wrong', 'attempts_remaining' => 4, 'message' => 'هذا الرمز غير صحيح.']);
        $token = $this->postJson('/api/login/check', ['request_id' => $id, 'code' => '123456', 'device' => 'Pixel 9'])
            ->assertOk()->assertJsonPath('user.phone', '+201001234567')->json('token');
        self::assertIsString($token);
        $this->getJson('/api/me')->assertUnauthorized();
        $this->withToken($token)->getJson('/api/me')->assertOk()->assertJsonPath('phone', '+201001234567');
        self::assertSame('Pixel 9', User::query()->sole()->tokens()->sole()->getAttribute('name'));

        $this->postJson('/api/login/check', ['request_id' => $id, 'code' => '123456'])->assertStatus(422)->assertJson(['reason' => 'expired']);
        $this->postJson('/api/login/check', ['request_id' => 'invented', 'code' => '123456'])->assertStatus(422)->assertJson(['reason' => 'expired']);
    }

    public function testRefusals(): void
    {
        $otp = WhatsAppOtp::fake();
        $this->postJson('/api/login/send', ['phone' => '123'])->assertStatus(422)->assertJsonValidationErrors('phone');
        $this->postJson('/api/login/send', [])->assertStatus(422)->assertJsonValidationErrors('phone');
        $this->postJson('/api/login/check', [])->assertStatus(422)->assertJsonValidationErrors(['request_id', 'code']);
        $otp->refuse('cooldown', 429, 30);
        $this->postJson('/api/login/send', ['phone' => '01001234567'])->assertStatus(429)->assertJson(['reason' => 'wait', 'retry_after' => 30])->assertJsonValidationErrors('phone');
    }

    public function testTriesAreCounted(): void
    {
        config(['whatsapp-otp.tries' => [2, 10]]);
        WhatsAppOtp::fake();
        $this->postJson('/api/login/check', ['request_id' => 'a', 'code' => '1'])->assertStatus(422);
        $this->postJson('/api/login/check', ['request_id' => 'b', 'code' => '1'])->assertStatus(422);
        $this->postJson('/api/login/check', ['request_id' => 'c', 'code' => '1'])->assertStatus(429);
    }
}
