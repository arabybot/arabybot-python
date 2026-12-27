<?php

declare(strict_types=1);

namespace ArabyBot\Webtrees\WhatsApp;

use Fisharebest\Webtrees\Elements\PhoneNumber;
use Fisharebest\Webtrees\Tree;

use function preg_match;

/**
 * A phone number as webtrees shows it, followed by a link that opens a WhatsApp chat with it.
 */
final class PhoneNumberWithWhatsApp extends PhoneNumber
{
    /** @param \Closure(string):string $link gives the HTML of the link, or nothing */
    public function __construct(string $label, private readonly \Closure $link)
    {
        parent::__construct($label);
    }

    public function value(string $value, Tree $tree): string
    {
        $html = parent::value($value, $tree);

        // On a right-to-left page the groups of "0100 123 4567" would change places.
        if (preg_match('/^[\d\s()+.\/-]+$/', $value) === 1) {
            $html = '<span dir="ltr">' . $html . '</span>';
        }

        return $html . ($this->link)($value);
    }
}
