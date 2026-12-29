<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class WhatsAppLoginTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void { parent::setUp(); config(['arabybot.base_url' => 'http://127.0.0.1:9999', 'arabybot.otp_public_key' => 'ab_otp_test', 'arabybot.otp_secret' => 'sk_otp_test']); }

    public function test_pages_open(): void { $this->get('/login')->assertOk()->assertSee('name="phone"', false); $this->get('/login/code')->assertOk()->assertSee('name="code"', false); }

    public function test_a_person_signs_in(): void
    {
        $this->post('/login', ['phone' => '٠١٠٠ ١٢٣ ٤٥٦٧'])->assertRedirect('/login/code');
        $this->post('/login/code', ['code' => '111111'])->assertSessionHasErrors('code'); $this->assertGuest();
        $this->post('/login/code', ['code' => '482913'])->assertRedirect('/'); $this->assertAuthenticated();
        $this->assertSame('+201001234567', User::sole()->phone);
        auth()->logout();
        $this->post('/login', ['phone' => '0100 123 4567'])->assertRedirect('/login/code'); $this->post('/login/code', ['code' => '٤٨٢٩١٣'])->assertRedirect('/'); $this->assertAuthenticated();
        $this->assertSame(1, User::count());
    }

    public function test_refusals(): void
    {
        $this->post('/login', ['phone' => '123'])->assertSessionHasErrors('phone');
        $this->post('/login', ['phone' => '+201001230000'])->assertSessionHasErrors('phone');
        $this->post('/login/code', ['code' => '482913'])->assertStatus(419);
        $this->post('/login', ['phone' => '01001234567']); $this->post('/login/code', ['code' => '482913']); auth()->logout();
        $this->post('/login/code', ['code' => '482913'])->assertStatus(419);
    }

    public function test_an_empty_code(): void { $this->post('/login', ['phone' => '01001234567']); $this->post('/login/code', [])->assertSessionHasErrors('code'); $this->assertGuest(); }

    public function test_limits(): void { foreach (range(1, 5) as $i) $this->post('/login', ['phone' => '123']); $this->post('/login', ['phone' => '123'])->assertStatus(429); }
}
