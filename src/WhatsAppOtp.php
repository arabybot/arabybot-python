<?php

declare(strict_types=1);

namespace ArabyBot\LaravelWhatsAppOtp;

use ArabyBot\ArabyBot;
use ArabyBot\ArabyBotException;
use ArabyBot\LaravelWhatsApp\PhoneNumber;
use Illuminate\Contracts\Config\Repository;

/** Sends a code to a WhatsApp number and checks what the person typed. The code itself never reaches your application. */
final class WhatsAppOtp
{
    public function __construct(private readonly ArabyBot $arabybot, private readonly Repository $config)
    {
    }

    /**
     * @param string $phone in any spelling; without a calling code it is a number of the country in the settings
     * @param string|null $language ar or en, by default the application's
     *
     * @throws OtpRefused
     */
    public function send(string $phone, ?string $language = null): SentCode
    {
        $number = $this->read($phone);
        try {
            $answer = $this->arabybot->otp->send([
                'phone' => $number,
                'lang' => ($language ?? app()->getLocale()) === 'ar' ? 'ar' : 'en',
            ]);
        } catch (ArabyBotException $e) {
            throw $this->told(OtpRefused::sending($e));
        }

        return $this->sent($answer, $number);
    }

    /**
     * A new code to the same number. The answer has a new id, and the earlier code stops being the one to check.
     *
     * @throws OtpRefused
     */
    public function resend(SentCode|string $code, string $phone = ''): SentCode
    {
        $id = $code instanceof SentCode ? $code->id : $code;
        try {
            $answer = $this->arabybot->otp->resend($id);
        } catch (ArabyBotException $e) {
            throw $this->told(OtpRefused::sending($e));
        }

        return $this->sent($answer + ['request_id' => $id], $code instanceof SentCode ? $code->phone : $phone);
    }

    /**
     * The number that the code was sent to, as +201001234567. It comes from ArabyBot and not from the visitor, so a code to
     * one's own phone never opens the account of somebody else.
     *
     * @throws OtpRefused when the code is wrong or no longer valid
     */
    public function check(SentCode|string $code, string $typed): string
    {
        // Arabic keyboards type ٤٨٢٩١٣, and people paste "482 913".
        $digits = (string) preg_replace_callback('/\p{Nd}/u', static fn (array $digit): string => (string) (mb_ord($digit[0]) & 15), $typed);
        $digits = (string) preg_replace('/\D+/', '', $digits);
        if ($digits === '') {
            throw OtpRefused::because('wrong');
        }
        try {
            $answer = $this->arabybot->otp->verify($code instanceof SentCode ? $code->id : $code, $digits);
        } catch (ArabyBotException $e) {
            throw $this->told(OtpRefused::checking($e));
        }
        $phone = $answer['phone'] ?? null;
        if (! is_string($phone) && ! is_int($phone)) {
            throw OtpRefused::because('expired');
        }

        return '+' . ltrim((string) $phone, '+');
    }

    /** @throws OtpRefused when the number is of a country that you do not send codes to */
    private function read(string $phone): string
    {
        $country = $this->config->get('whatsapp-otp.country');
        $number = PhoneNumber::read($phone, is_string($country) && $country !== '' ? strtoupper($country) : null);
        if ($number === null) {
            throw OtpRefused::because('not_sent');
        }
        $countries = $this->config->get('whatsapp-otp.countries');
        if (is_array($countries) && $countries !== [] && ! in_array($number->country, $countries, true)) {
            throw OtpRefused::because('country');
        }

        return $number->e164;
    }

    /** @param array<string, mixed> $answer */
    private function sent(array $answer, string $phone): SentCode
    {
        $id = $answer['request_id'] ?? null;
        $expires = $answer['expires_in'] ?? null;
        if (! is_scalar($id) || (string) $id === '') {
            throw OtpRefused::because('not_sent');
        }

        return new SentCode((string) $id, $phone, is_numeric($expires) ? (int) $expires : 300);
    }

    /** A person sees a polite sentence; what is wrong with your keys or balance goes to your log. */
    private function told(OtpRefused $refused): OtpRefused
    {
        if ($refused->isYours()) {
            report($refused->getPrevious() ?? $refused);
        }

        return $refused;
    }
}
