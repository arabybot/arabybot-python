<?php

declare(strict_types=1);

namespace ArabyBot\ContaoWhatsapp\Parcel;

use Terminal42\NotificationCenterBundle\Parcel\Stamp\StampInterface;

/**
 * The finished message: every token is already replaced.
 */
final class WhatsappStamp implements StampInterface
{
    /**
     * @param list<array{phone: string, visitor: bool}> $to        whether the number came from a token, such as a form field
     * @param list<string>                              $refused   what was written as a recipient and is not a phone number
     * @param list<string>                              $variables
     */
    public function __construct(
        public readonly array $to,
        public readonly array $refused,
        public readonly string $template,
        public readonly string $language,
        public readonly array $variables,
    ) {
    }

    public function toArray(): array
    {
        return get_object_vars($this);
    }

    public static function fromArray(array $data): self
    {
        return new self($data['to'], $data['refused'], $data['template'], $data['language'], $data['variables']);
    }
}
