<?php

declare(strict_types=1);

namespace ArabyBot\Webtrees\WhatsApp;

use Fisharebest\Webtrees\Auth;
use Fisharebest\Webtrees\FlashMessages;
use Fisharebest\Webtrees\GedcomRecord;
use Fisharebest\Webtrees\I18N;
use Fisharebest\Webtrees\Individual;
use Fisharebest\Webtrees\Module\AbstractModule;
use Fisharebest\Webtrees\Module\ModuleConfigInterface;
use Fisharebest\Webtrees\Module\ModuleConfigTrait;
use Fisharebest\Webtrees\Module\ModuleCustomInterface;
use Fisharebest\Webtrees\Module\ModuleCustomTrait;
use Fisharebest\Webtrees\Module\ModuleShareInterface;
use Fisharebest\Webtrees\Module\ModuleShareTrait;
use Fisharebest\Webtrees\Registry;
use Fisharebest\Webtrees\Validator;
use Fisharebest\Webtrees\View;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;

/**
 * Send a person's page to the family on WhatsApp, and open a chat from a phone number in the tree.
 */
final class WhatsAppModule extends AbstractModule implements ModuleCustomInterface, ModuleConfigInterface, ModuleShareInterface
{
    use ModuleConfigTrait;
    use ModuleCustomTrait;
    use ModuleShareTrait;

    public const string VERSION = '1.0.0';

    /** Where a phone number belongs to somebody who can be written to. */
    private const array PHONE_TAGS = ['INDI:*:PHON', 'FAM:*:PHON', 'REPO:PHON', 'SUBM:PHON'];

    private PhoneBook|null $phone_book = null;

    public function title(): string
    {
        return I18N::translate('WhatsApp');
    }

    public function description(): string
    {
        return I18N::translate('Send a person’s page on WhatsApp, and open a chat from a phone number in the tree.');
    }

    public function customModuleAuthorName(): string
    {
        return 'ArabyBot';
    }

    public function customModuleVersion(): string
    {
        return self::VERSION;
    }

    public function customModuleLatestVersionUrl(): string
    {
        return 'https://raw.githubusercontent.com/arabybot/webtrees-whatsapp/main/latest-version.txt';
    }

    public function customModuleSupportUrl(): string
    {
        return 'https://github.com/arabybot/webtrees-whatsapp';
    }

    public function resourcesFolder(): string
    {
        return dirname(__DIR__) . '/resources/';
    }

    /** @return array<string,string> */
    public function customTranslations(string $language): array
    {
        $file = $this->resourcesFolder() . 'lang/' . substr($language, 0, 2) . '.php';

        return preg_match('/^[a-z]{2}\b/', $language) === 1 && is_file($file) ? require $file : [];
    }

    public function boot(): void
    {
        View::registerNamespace($this->name(), $this->resourcesFolder() . 'views/');

        if ($this->getPreference('phones', '1') !== '1') {
            return;
        }

        $factory = Registry::elementFactory();

        foreach (self::PHONE_TAGS as $tag) {
            $factory->registerTags([$tag => new PhoneNumberWithWhatsApp($factory->make($tag)->label(), $this->chatLink(...))]);
        }
    }

    /** The WhatsApp row of the “Share” window. */
    public function share(GedcomRecord $record): string
    {
        // What a visitor may not see on the page must not leave the site inside a message either.
        $public = $record->canShow(Auth::PRIV_PRIVATE) && $record->canShowName(Auth::PRIV_PRIVATE);

        return view($this->name() . '::share', [
            'public' => $public,
            'url'    => 'https://wa.me/?text=' . rawurlencode($this->message($record, $public)),
        ]);
    }

    /** The link after a phone number, or nothing when the number cannot have WhatsApp. */
    public function chatLink(string $value): string
    {
        $number = $this->phoneBook()->whatsapp($value, $this->getPreference('country'));

        return $number === null ? '' : ' ' . view($this->name() . '::chat', ['number' => $number]);
    }

    public function getAdminAction(ServerRequestInterface $request): ResponseInterface
    {
        $this->layout = 'layouts/administration';

        return $this->viewResponse($this->name() . '::config', [
            'countries' => ['' => I18N::translate('Not set: only numbers that start with + or 00')] + $this->phoneBook()->countries(I18N::languageTag()),
            'country'   => $this->getPreference('country'),
            'phones'    => $this->getPreference('phones', '1') === '1',
            'title'     => $this->title(),
        ]);
    }

    public function postAdminAction(ServerRequestInterface $request): ResponseInterface
    {
        $countries = $this->phoneBook()->countries('en');
        $country   = Validator::parsedBody($request)->string('country', '');

        $this->setPreference('country', isset($countries[$country]) ? $country : '');
        $this->setPreference('phones', Validator::parsedBody($request)->boolean('phones', false) ? '1' : '0');

        FlashMessages::addMessage(I18N::translate('The preferences for the module “%s” have been updated.', $this->title()), 'success');

        return redirect($this->getConfigLink());
    }

    private function message(GedcomRecord $record, bool $public): string
    {
        $url = $record->url();

        if (!$public) {
            // The end of the address spells the name in Latin letters: leave it out.
            $slug = Registry::slugFactory()->make($record);

            return $slug === '' ? $url : (string) preg_replace('~(?:/|%2F)' . preg_quote(rawurlencode($slug), '~') . '$~', '', $url);
        }

        $name = self::plain($record->fullName());

        if ($record instanceof Individual) {
            $years = self::plain($record->lifespan());
            $name .= $years === '' ? '' : ' (' . $years . ')';
        }

        return $name . "\n" . $url;
    }

    private static function plain(string $html): string
    {
        return trim(html_entity_decode(strip_tags($html), ENT_QUOTES | ENT_HTML5, 'UTF-8'));
    }

    private function phoneBook(): PhoneBook
    {
        return $this->phone_book ??= new PhoneBook($this->resourcesFolder() . 'data/regions.json');
    }
}
