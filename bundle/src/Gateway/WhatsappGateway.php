<?php

declare(strict_types=1);

namespace ArabyBot\ContaoWhatsapp\Gateway;

use ArabyBot\ContaoWhatsapp\Message\Limits;
use ArabyBot\ContaoWhatsapp\Message\Sender;
use ArabyBot\ContaoWhatsapp\Message\Text;
use ArabyBot\ContaoWhatsapp\Parcel\WhatsappStamp;
use Terminal42\NotificationCenterBundle\Exception\Parcel\CouldNotDeliverParcelException;
use Terminal42\NotificationCenterBundle\Gateway\AbstractGateway;
use Terminal42\NotificationCenterBundle\Parcel\Parcel;
use Terminal42\NotificationCenterBundle\Parcel\Stamp\GatewayConfigStamp;
use Terminal42\NotificationCenterBundle\Parcel\Stamp\LanguageConfigStamp;
use Terminal42\NotificationCenterBundle\Receipt\Receipt;

final class WhatsappGateway extends AbstractGateway
{
    public const NAME = 'whatsapp';

    /** The token can stay out of the database, in .env.local. */
    public const TOKEN = 'WHATSAPP_ACCESS_TOKEN';

    public function __construct(
        private readonly Sender $sender,
        private readonly Limits $limits,
    ) {
    }

    public function getName(): string
    {
        return self::NAME;
    }

    protected function getRequiredStampsForSealing(): array
    {
        return [LanguageConfigStamp::class, GatewayConfigStamp::class];
    }

    protected function getRequiredStampsForSending(): array
    {
        return [WhatsappStamp::class, GatewayConfigStamp::class];
    }

    protected function doSealParcel(Parcel $parcel): Parcel
    {
        $message = $parcel->getStamp(LanguageConfigStamp::class)->languageConfig;
        $country = $parcel->getStamp(GatewayConfigStamp::class)->gatewayConfig->getString('whatsapp_country');
        $to = [];
        $refused = [];

        foreach (explode(',', $message->getString('whatsapp_to')) as $written) {
            // One entry is one number, whatever a visitor types in the field behind it.
            $visitor = str_contains($written, '##');
            $value = $this->fill($parcel, $written);

            if ('' === trim($value)) {
                continue;
            }

            if (null === ($phone = Text::phone($value, $country))) {
                $refused[] = $visitor ? trim($written) : Text::variable($value);
            } else {
                $to[$phone] = ['phone' => $phone, 'visitor' => $visitor];
            }
        }

        // The lines are parted before the tokens are replaced: a visitor's line break makes no new variable.
        $lines = preg_split('/\R/', trim($message->getString('whatsapp_variables')));
        $variables = [];

        foreach ([''] === $lines ? [] : $lines as $line) {
            $variables[] = Text::variable($this->fill($parcel, $line));
        }

        return $parcel->seal()->withStamp(new WhatsappStamp(
            array_values($to),
            $refused,
            trim($message->getString('whatsapp_template')),
            trim($message->getString('whatsapp_language')),
            $variables,
        ));
    }

    protected function doSendParcel(Parcel $parcel): Receipt
    {
        $gateway = $parcel->getStamp(GatewayConfigStamp::class)->gatewayConfig;
        $message = $parcel->getStamp(WhatsappStamp::class);
        $provider = $gateway->getString('whatsapp_provider') ?: 'meta';
        $token = trim($gateway->getString('whatsapp_token') ?: (string) ($_SERVER[self::TOKEN] ?? $_ENV[self::TOKEN] ?? ''));
        $phoneNumberId = (string) preg_replace('/\D+/', '', $gateway->getString('whatsapp_phone_number_id'));

        $missing = match (true) {
            '' === $token => 'the gateway has no access token',
            'meta' === $provider && '' === $phoneNumberId => 'the gateway has no phone number ID',
            '' === $message->template => 'the message has no template name',
            '' === $message->language => 'the message has no template language',
            [] === $message->to && [] === $message->refused => 'there is no phone number to send to, perhaps because the field was left empty',
            default => '',
        };

        if ('' !== $missing) {
            return $this->failed($parcel, $missing);
        }

        $problems = array_map(
            static fn (string $written): string => '"'.$written.'" is not a phone number with its country code',
            $message->refused,
        );

        foreach ($message->to as ['phone' => $phone, 'visitor' => $visitor]) {
            $problem = $this->limits->refuse($gateway->getId(), $phone, $visitor, $gateway->getInt('whatsapp_per_hour'), $gateway->getInt('whatsapp_per_number'))
                ?: $this->sender->send($provider, $token, $phoneNumberId, $phone, $message->template, $message->language, $message->variables);

            if ('' !== $problem) {
                $problems[] = Text::mask($phone).': '.$problem;
            }
        }

        return [] === $problems ? Receipt::createForSuccessfulDelivery($parcel) : $this->failed($parcel, implode('; ', $problems));
    }

    /**
     * Insert tags first: what a visitor typed is put in last and is never read as one.
     */
    private function fill(Parcel $parcel, string $text): string
    {
        return $this->replaceTokens($parcel, $this->replaceInsertTags($text));
    }

    private function failed(Parcel $parcel, string $why): Receipt
    {
        return Receipt::createForUnsuccessfulDelivery(
            $parcel,
            CouldNotDeliverParcelException::becauseOfGatewayException(self::NAME, 0, new \RuntimeException($why)),
        );
    }
}
