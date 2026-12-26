<?php

declare(strict_types=1);

namespace ArabyBot\LaravelWhatsApp\Rules;

use ArabyBot\LaravelWhatsApp\PhoneNumber;
use Closure;
use Illuminate\Contracts\Validation\DataAwareRule;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Contracts\Validation\ValidatorAwareRule;
use Illuminate\Support\Arr;
use Illuminate\Validation\Validator;

/**
 * A phone number of one of the 22 Arab countries. The validated data holds it as +201001234567.
 *
 * ```php
 * $data = $request->validate(['phone' => ['required', new ArabPhone('EG')]]);
 * ```
 */
final class ArabPhone implements DataAwareRule, ValidationRule, ValidatorAwareRule
{
    /** @var array<mixed> */
    private array $data = [];

    private ?Validator $validator = null;

    /**
     * @param string|null $country the country of numbers typed without a calling code: its two letters, or the name of
     * the form's field that holds them. Without it, only numbers with a calling code are accepted.
     * @param bool $mobile whether only mobile numbers are accepted
     * @param bool $rewrite whether the validated data gets the international form
     */
    public function __construct(
        private readonly ?string $country = null,
        private readonly bool $mobile = true,
        private readonly bool $rewrite = true,
    ) {
    }

    /**
     * @param array<mixed> $data
     */
    public function setData(array $data): static
    {
        $this->data = $data;

        return $this;
    }

    /**
     * @param \Illuminate\Contracts\Validation\Validator $validator
     */
    public function setValidator($validator): static
    {
        $this->validator = $validator instanceof Validator ? $validator : null;

        return $this;
    }

    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        $country = $this->country();
        $number = is_string($value) || is_int($value) ? PhoneNumber::read((string) $value, $country) : null;
        if ($number === null) {
            $country === null
                ? $fail('laravel-whatsapp::messages.calling_code')->translate()
                : $fail('laravel-whatsapp::messages.number')->translate([
                    'country' => PhoneNumber::nameOf($country, app()->getLocale()),
                    'example' => PhoneNumber::example($country),
                ]);
        } elseif ($this->mobile && ! $number->isMobile) {
            $fail('laravel-whatsapp::messages.mobile')->translate();
        } elseif ($this->rewrite) {
            $this->validator?->setValue($attribute, $number->e164);
        }
    }

    private function country(): ?string
    {
        if ($this->country === null || in_array(strtoupper($this->country), PhoneNumber::countries(), true)) {
            return $this->country;
        }
        // What a person chose in the form may be anything, so a country that is not Arab counts as none.
        $chosen = Arr::get($this->data, $this->country);

        return is_string($chosen) && in_array(strtoupper($chosen), PhoneNumber::countries(), true) ? $chosen : null;
    }
}
