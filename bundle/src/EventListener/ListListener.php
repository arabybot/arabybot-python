<?php

declare(strict_types=1);

namespace ArabyHost\ContaoDomainExpiry\EventListener;

use ArabyHost\ContaoDomainExpiry\Address;
use ArabyHost\ContaoDomainExpiry\Watch;
use ArabyHost\ContaoDomainExpiry\Words;
use Contao\CoreBundle\DataContainer\RecordLabel;
use Contao\CoreBundle\DependencyInjection\Attribute\AsCallback;
use Symfony\Component\HttpFoundation\RequestStack;

/**
 * The list under System > Domain expiry.
 */
class ListListener
{
    public function __construct(
        private readonly Watch $watch,
        private readonly Words $words,
        private readonly RequestStack $requestStack,
    ) {
    }

    /**
     * An address that was just added gets its dates when the list opens, not the next day.
     */
    #[AsCallback('tl_domain_expiry', 'config.onload')]
    public function read(): void
    {
        $request = $this->requestStack->getCurrentRequest();

        if (null !== $request && !$request->query->has('act') && $request->isMethod('GET')) {
            $this->watch->read(12, new: true);
        }
    }

    /**
     * @param array<string, mixed> $row
     *
     * @return RecordLabel|list<string>
     */
    #[AsCallback('tl_domain_expiry', 'list.label.label')]
    public function label(array $row): RecordLabel|array
    {
        $columns = [
            htmlspecialchars(Address::readable((string) $row['address'])),
            $this->cell((int) $row['domain_expires'], (string) $row['domain_note'], (int) $row['checked']),
            $this->cell((int) $row['certificate_expires'], (string) $row['certificate_note'], (int) $row['checked']),
        ];

        // Contao 6 escapes a plain array, Contao 5 expects one.
        return method_exists(RecordLabel::class, 'fromHtml') ? RecordLabel::fromHtml($columns) : $columns;
    }

    #[AsCallback('tl_domain_expiry', 'fields.address.save')]
    public function clean(mixed $value): string
    {
        return Address::clean((string) $value) ?? throw new \InvalidArgumentException($this->words->say('address_error'));
    }

    #[AsCallback('tl_domain_expiry', 'fields.address.load')]
    public function show(mixed $value): string
    {
        return Address::readable((string) $value);
    }

    private function cell(int $expires, string $note, int $checked): string
    {
        if (0 === $expires) {
            return '<span class="tl_gray">'.htmlspecialchars($this->words->say('note_'.(0 === $checked ? 'waiting' : $note))).'</span>';
        }

        $text = gmdate('Y-m-d', $expires).' <span class="tl_gray">'.htmlspecialchars($this->words->when($expires)).'</span>';

        return Watch::left($expires) < 7 ? '<strong class="tl_red">'.$text.'</strong>' : $text;
    }
}
