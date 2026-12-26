<?php

declare(strict_types=1);

namespace ArabyBot\LaravelWhatsApp\Tests;

use ArabyBot\LaravelWhatsApp\Rules\ArabPhone;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\ValidationException;

final class RuleTest extends TestCase
{
    /**
     * @param array<string, mixed> $form
     * @param array<string, mixed> $rules
     */
    private static function error(array $form, array $rules): ?string
    {
        return Validator::make($form, $rules)->errors()->first() ?: null;
    }

    public function testTheValidatedDataHasTheInternationalForm(): void
    {
        $data = Validator::make(['phone' => '٠١٠٠ ١٢٣ ٤٥٦٧'], ['phone' => ['required', new ArabPhone('EG')]])->validate();

        self::assertSame(['phone' => '+201001234567'], $data);
        self::assertSame(['phone' => '0100 123 4567'], Validator::make(['phone' => '0100 123 4567'], ['phone' => new ArabPhone('EG', rewrite: false)])->validate());
    }

    public function testInsideAList(): void
    {
        $form = ['people' => [['phone' => '0100 123 4567'], ['phone' => '+966 50 123 4567']]];

        self::assertSame(
            ['people' => [['phone' => '+201001234567'], ['phone' => '+966501234567']]],
            Validator::make($form, ['people.*.phone' => new ArabPhone('EG')])->validate(),
        );
    }

    public function testTheCountryMayBeAnotherField(): void
    {
        $rules = ['country' => 'required', 'phone' => new ArabPhone('country')];

        self::assertSame('+966501234567', Validator::make(['country' => 'SA', 'phone' => '0501234567'], $rules)->validate()['phone']);
        self::assertSame(
            'Type the phone with its country code, such as +20 100 123 4567.',
            self::error(['country' => 'FR', 'phone' => '0612345678'], $rules),
        );
        self::assertSame('+201001234567', Validator::make(['country' => ['x'], 'phone' => '+201001234567'], ['phone' => new ArabPhone('country')])->validate()['phone']);
    }

    public function testEachMistakeHasItsSentence(): void
    {
        self::assertSame('The phone is not a phone number of Egypt. Type it like 01001234567, or with its country code.', self::error(['phone' => '0100 123'], ['phone' => new ArabPhone('EG')]));
        self::assertSame('The phone must be a mobile number.', self::error(['phone' => '02 2391 2345'], ['phone' => new ArabPhone('EG')]));
        self::assertNull(self::error(['phone' => '02 2391 2345'], ['phone' => new ArabPhone('EG', mobile: false)]));
        self::assertNotNull(self::error(['phone' => ['0100 123 4567']], ['phone' => new ArabPhone('EG')]));
    }

    public function testInArabic(): void
    {
        $this->app->setLocale('ar');

        self::assertSame(
            "حقل phone ليس رقم هاتف صحيحًا (مصر). اكتبه مثل \u{2066}01001234567\u{2069} أو مع كود الدولة.",
            self::error(['phone' => '0100 123'], ['phone' => new ArabPhone('EG')]),
        );
    }

    public function testARefusedNumberIsNotRewritten(): void
    {
        try {
            Validator::make(['phone' => '0100 123 4567', 'name' => ''], ['phone' => new ArabPhone('EG'), 'name' => 'required'])->validate();
            self::fail('Nothing was thrown.');
        } catch (ValidationException $e) {
            self::assertSame(['name'], array_keys($e->errors()));
        }
    }
}
