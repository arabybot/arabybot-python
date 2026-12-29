<?php

declare(strict_types=1);

namespace ArabyBot\LaravelWhatsAppOtp\Tests;

use ArabyBot\LaravelWhatsAppOtp\Accounts;
use ArabyBot\LaravelWhatsAppOtp\Facades\WhatsAppOtp;
use Illuminate\Auth\Events\Registered;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Route;

final class LoginTest extends TestCase
{
    public function testAPersonGetsAnAccountAndComesBackToIt(): void
    {
        Event::fake([Registered::class]);
        $otp = WhatsAppOtp::fake('482913');

        $this->get('/orders')->assertRedirect('/login');
        $this->get('/login')->assertOk()->assertSee('name="phone"', false);
        $this->post('/login', ['phone' => '٠١٠٠ ١٢٣ ٤٥٦٧'])->assertRedirect('/login/code');
        $otp->assertSentTo('+201001234567', 1);
        $this->get('/login/code')->assertOk()->assertSee('+201001234567');
        $this->post('/login/code', ['code' => '111111'])->assertSessionHasErrors(['code' => 'This code is wrong.']);
        $this->assertGuest();
        $this->post('/login/code', ['code' => '٤٨٢ ٩١٣'])->assertRedirect('/orders');
        $this->assertAuthenticated();
        self::assertSame('+201001234567', User::query()->sole()->getAttribute('phone'));

        auth()->logout();
        $this->post('/login', ['phone' => '+20 100 123 4567']);
        $this->post('/login/code', ['code' => '482913'])->assertRedirect('/');
        self::assertSame(1, User::query()->count());
        Event::assertDispatchedTimes(Registered::class, 1);
    }

    public function testACodeWorksOnce(): void
    {
        WhatsAppOtp::fake();
        $this->post('/login', ['phone' => '01001234567']);
        $this->post('/login/code', ['code' => '123456']);
        auth()->logout();

        $this->post('/login/code', ['code' => '123456'])->assertRedirect('/login');
        $this->get('/login/code')->assertRedirect('/login');
        $this->post('/login/resend')->assertRedirect('/login');
        $this->assertGuest();
    }

    public function testTheSessionBelongsToTheNumberThatReceivedTheCode(): void
    {
        WhatsAppOtp::fake();
        User::query()->forceCreate(['name' => 'Sara', 'phone' => '+201009999999']);
        $this->post('/login', ['phone' => '01001234567']);
        $this->post('/login/code', ['code' => '123456', 'phone' => '+201009999999']);

        self::assertSame('+201001234567', auth()->user()?->getAttribute('phone'));
    }

    public function testWhatAPersonReads(): void
    {
        $otp = WhatsAppOtp::fake();
        $this->post('/login', ['phone' => '123'])->assertSessionHasErrors('phone');
        $otp->assertNothingSent();

        $this->post('/login', ['phone' => '01001234567']);
        $otp->expire();
        $this->post('/login/code', ['code' => '123456'])->assertSessionHasErrors(['code' => 'This code has expired. Ask for a new one.']);
        $this->post('/login/code', ['code' => ''])->assertSessionHasErrors(['code' => 'This code is wrong.']);

        $otp->refuse('cooldown', 429, 42);
        $this->from('/login/code')->post('/login/resend')->assertRedirect('/login/code')->assertSessionHasErrors(['code' => 'Wait 42 seconds, then ask for the code again.']);
        $otp->refuse('insufficient_balance', 402);
        $this->post('/login', ['phone' => '01001234567'])->assertSessionHasErrors(['phone' => 'The code was not sent. Check the number, or try again in a few minutes.']);
    }

    public function testANewCodeReplacesTheFirst(): void
    {
        $otp = WhatsAppOtp::fake();
        $this->post('/login', ['phone' => '01001234567']);
        $this->post('/login/resend')->assertRedirect('/login/code');
        $this->get('/login/code')->assertSee('We sent a new code.');
        $otp->assertSentTo('+201001234567', 2);
        $this->post('/login/code', ['code' => '123456'])->assertRedirect('/');
    }

    public function testFiveTries(): void
    {
        WhatsAppOtp::fake();
        $this->post('/login', ['phone' => '01001234567']);
        foreach (range(1, 4) as $try) {
            $this->post('/login/code', ['code' => '000000'])->assertSessionHasErrors(['code' => 'This code is wrong.']);
        }
        $this->post('/login/code', ['code' => '000000'])->assertSessionHasErrors(['code' => 'Too many tries. Ask for a new code.']);
        $this->post('/login/code', ['code' => '123456'])->assertSessionHasErrors(['code' => 'Too many tries. Ask for a new code.']);
        $this->assertGuest();
    }

    public function testCodesAreCountedByNumberAndByVisitor(): void
    {
        config(['whatsapp-otp.limits' => ['phone' => [2, 10], 'visitor' => [3, 60]]]);
        $otp = WhatsAppOtp::fake();
        $this->post('/login', ['phone' => '01001234567'])->assertRedirect('/login/code');
        $this->post('/login', ['phone' => '+201001234567'])->assertRedirect('/login/code');
        $this->post('/login', ['phone' => '01001234567'])->assertSessionHasErrors('phone');
        $otp->assertSentTo('+201001234567', 2);

        $this->post('/login', ['phone' => '01001234568'])->assertRedirect('/login/code');
        $this->post('/login', ['phone' => '01001234569'])->assertSessionHasErrors('phone');
        $this->withServerVariables(['REMOTE_ADDR' => '10.0.0.9'])->post('/login', ['phone' => '01001234569'])->assertRedirect('/login/code');

        config(['whatsapp-otp.limits' => null]);
        foreach (range(1, 6) as $i) {
            $this->post('/login', ['phone' => '01001234567'])->assertRedirect('/login/code');
        }
    }

    public function testOnlyYourCountries(): void
    {
        config(['whatsapp-otp.countries' => ['EG', 'SA']]);
        $otp = WhatsAppOtp::fake();
        $this->post('/login', ['phone' => '+971 50 123 4567'])->assertSessionHasErrors(['phone' => 'We do not send codes to numbers of this country.']);
        $otp->assertNothingSent();
        $this->post('/login', ['phone' => '+966 50 123 4567'])->assertRedirect('/login/code');
    }

    public function testOnlyPeopleWithAnAccount(): void
    {
        config(['whatsapp-otp.register' => false]);
        WhatsAppOtp::fake();
        $this->post('/login', ['phone' => '01001234567']);
        $this->post('/login/code', ['code' => '123456'])->assertSessionHasErrors(['code' => 'There is no account with this number.']);
        self::assertSame(0, User::query()->count());
    }

    public function testYourOwnWayToAnAccount(): void
    {
        Accounts::using(static fn (string $phone): User => User::query()->forceCreate(['name' => 'Guest', 'phone' => $phone]));
        WhatsAppOtp::fake();
        $this->post('/login', ['phone' => '01001234567']);
        $this->post('/login/code', ['code' => '123456'])->assertRedirect('/');
        self::assertSame('Guest', auth()->user()?->getAttribute('name'));
    }

    public function testAnotherAddressAndName(): void
    {
        Route::middleware('web')->group(static fn () => Route::whatsappLogin('/shop/enter', 'shop.enter'));
        Route::getRoutes()->refreshNameLookups();
        WhatsAppOtp::fake();
        $this->get('/shop/enter')->assertOk()->assertSee('/shop/enter"', false);
        $this->get('/shop/enter/code')->assertRedirect('/shop/enter');
        $this->post('/shop/enter', ['phone' => '01001234567'])->assertRedirect('/shop/enter/code');
        $this->post('/shop/enter/code', ['code' => '123456'])->assertRedirect('/');
        $this->assertAuthenticated();
    }

    public function testArabic(): void
    {
        app()->setLocale('ar');
        WhatsAppOtp::fake();
        $this->get('/login')->assertSee('dir="rtl"', false)->assertSee('رقم واتساب');
        $this->post('/login', ['phone' => '01001234567']);
        $this->get('/login/code')->assertSee('الرمز الذي وصلك على واتساب');
        $this->post('/login/code', ['code' => '1'])->assertSessionHasErrors(['code' => 'هذا الرمز غير صحيح.']);
        self::assertSame(array_keys((array) trans('whatsapp-otp::messages', [], 'en')), array_keys((array) trans('whatsapp-otp::messages', [], 'ar')));
    }

    /** Keeps the pages for a look at them when PAGES names a folder. */
    public function testPages(): void
    {
        $folder = (string) getenv('PAGES');
        foreach (['en', 'ar'] as $locale) {
            app()->setLocale($locale);
            WhatsAppOtp::fake();
            $pages = ['phone' => $this->get('/login')->assertOk()->getContent()];
            $this->post('/login', ['phone' => '01001234567']);
            $pages['code'] = $this->get('/login/code')->assertOk()->getContent();
            $this->from('/login/code')->post('/login/code', ['code' => '111111']);
            $pages['wrong'] = $this->get('/login/code')->assertSee('role="alert"', false)->getContent();
            foreach ($pages as $name => $html) {
                self::assertStringNotContainsString('whatsapp-otp::', (string) $html);
                $folder === '' || file_put_contents("$folder/$locale-$name.html", (string) $html);
            }
        }
    }
}
