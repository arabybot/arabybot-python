<?php

declare(strict_types=1);

namespace ArabyHost\ContaoDomainExpiry;

use Symfony\Contracts\Translation\TranslatorInterface;

/**
 * The sentences, in the language of the reader.
 */
class Words
{
    public function __construct(private readonly TranslatorInterface $translator)
    {
    }

    /**
     * @param array<int|string> $values what goes in the places of the sentence
     */
    public function say(string $key, array $values = [], string|null $language = null): string
    {
        return $this->translator->trans('tl_domain_expiry.'.$key, $values, 'contao_tl_domain_expiry', $language);
    }

    /**
     * "in 12 days", "today", "3 days ago".
     */
    public function when(int $expires, string|null $language = null): string
    {
        $days = Watch::left($expires);

        return match (true) {
            0 === $days => $this->say('today', [], $language),
            1 === $days => $this->say('tomorrow', [], $language),
            $days > 1 => $this->say('in_days', [$days], $language),
            -1 === $days => $this->say('yesterday', [], $language),
            default => $this->say('days_ago', [-$days], $language),
        };
    }

    /**
     * One date as a sentence: "The domain example.org expires in 12 days (2027-01-10)."
     *
     * @param array{name: string, what: string, expires: int} $item
     */
    public function sentence(array $item, string|null $language = null): string
    {
        return $this->say($item['what'].($item['expires'] < time() ? '_over' : '_soon'), [
            Address::readable($item['name']),
            $this->when($item['expires'], $language),
            gmdate('Y-m-d', $item['expires']),
        ], $language);
    }
}
