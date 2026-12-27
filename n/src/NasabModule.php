<?php

declare(strict_types=1);

namespace ArabyHost\Webtrees\Nasab;

use Fisharebest\Webtrees\Family;
use Fisharebest\Webtrees\FlashMessages;
use Fisharebest\Webtrees\I18N;
use Fisharebest\Webtrees\Individual;
use Fisharebest\Webtrees\Module\AbstractModule;
use Fisharebest\Webtrees\Module\ModuleConfigInterface;
use Fisharebest\Webtrees\Module\ModuleConfigTrait;
use Fisharebest\Webtrees\Module\ModuleCustomInterface;
use Fisharebest\Webtrees\Module\ModuleCustomTrait;
use Fisharebest\Webtrees\Module\ModuleSidebarInterface;
use Fisharebest\Webtrees\Module\ModuleSidebarTrait;
use Fisharebest\Webtrees\Validator;
use Fisharebest\Webtrees\View;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\ServerRequestInterface;

/**
 * The lineage name of a person (nasab) in the sidebar: محمود بن حسن بن علي السلحدار
 */
final class NasabModule extends AbstractModule implements ModuleCustomInterface, ModuleConfigInterface, ModuleSidebarInterface
{
    use ModuleConfigTrait;
    use ModuleCustomTrait;
    use ModuleSidebarTrait;

    public const string VERSION = '1.0.0';

    private const string DEFAULT_FATHERS = '5';

    /** Families a child does not take a lineage from. */
    private const array NOT_BY_BIRTH = ['ADOPTED', 'FOSTER', 'SEALING'];

    /** A tree that says someone is their own ancestor must not keep us here for ever. */
    private const int MOST_FATHERS = 100;

    public function title(): string
    {
        return I18N::translate('Lineage name');
    }

    public function description(): string
    {
        return I18N::translate('A sidebar with the name of a person and the fathers above, the way Arabic writes it: Mahmoud bin Hassan bin Ali.');
    }

    public function customModuleAuthorName(): string
    {
        return 'ArabyHost';
    }

    public function customModuleVersion(): string
    {
        return self::VERSION;
    }

    public function customModuleLatestVersionUrl(): string
    {
        return 'https://raw.githubusercontent.com/arabyhost/webtrees-nasab/main/latest-version.txt';
    }

    public function customModuleSupportUrl(): string
    {
        return 'https://github.com/arabyhost/webtrees-nasab';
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
    }

    public function defaultSidebarOrder(): int
    {
        return 1;
    }

    public function hasSidebarContent(Individual $individual): bool
    {
        return count($this->people($individual)) > 1;
    }

    public function getSidebarContent(Individual $individual): string
    {
        $people   = $this->people($individual);
        $surname  = $this->getPreference('surname', '1') === '1' ? $this->surname($individual) : '';
        $spelling = $this->getPreference('spelling', 'bin');

        return view($this->name() . '::sidebar', [
            'id'      => 'nasab-' . $individual->xref(),
            'joins'   => Lineage::joins($people, $spelling),
            'line'    => Lineage::write($people, $surname, $spelling),
            'people'  => $people,
            'surname' => $surname,
        ]);
    }

    public function getAdminAction(ServerRequestInterface $request): ResponseInterface
    {
        $this->layout = 'layouts/administration';

        $fathers = array_combine(range(1, 15), array_map(I18N::number(...), range(1, 15)));

        return $this->viewResponse($this->name() . '::config', [
            'choices'   => $fathers + [self::MOST_FATHERS => I18N::translate('All')],
            'fathers'   => $this->getPreference('fathers', self::DEFAULT_FATHERS),
            'spelling'  => $this->getPreference('spelling', 'bin'),
            'spellings' => array_map(static fn (array $words): string => implode(' / ', $words), Lineage::SPELLINGS),
            'surname'   => $this->getPreference('surname', '1') === '1',
            'title'     => $this->title(),
        ]);
    }

    public function postAdminAction(ServerRequestInterface $request): ResponseInterface
    {
        $body     = Validator::parsedBody($request);
        $spelling = $body->string('spelling', 'bin');

        $this->setPreference('fathers', (string) max(1, min(self::MOST_FATHERS, $body->integer('fathers', (int) self::DEFAULT_FATHERS))));
        $this->setPreference('spelling', isset(Lineage::SPELLINGS[$spelling]) ? $spelling : 'bin');
        $this->setPreference('surname', $body->boolean('surname', false) ? '1' : '0');

        FlashMessages::addMessage(I18N::translate('The preferences for the module “%s” have been updated.', $this->title()), 'success');

        return redirect($this->getConfigLink());
    }

    /**
     * The person, the father, the grandfather … as far up as the visitor may see.
     *
     * @return list<array{name:string,sex:string,url:string}>
     */
    private function people(Individual $individual): array
    {
        $line = [];
        $most = (int) $this->getPreference('fathers', self::DEFAULT_FATHERS);

        for ($person = $individual; $person instanceof Individual && count($line) <= $most; $person = $this->father($person)) {
            if (!$person->canShowName() || isset($line[$person->xref()]) || self::given($person) === '') {
                break;
            }

            $line[$person->xref()] = $person;
        }

        $line   = array_values($line);
        $people = [];

        foreach ($line as $place => $person) {
            $above = $line[$place + 1] ?? $this->visibleFather($person);

            $people[] = [
                'name' => Lineage::ownName(self::given($person), $above === null ? null : self::given($above)),
                'sex'  => $person->sex(),
                'url'  => $person->url(),
            ];
        }

        return $people;
    }

    /** The father by birth. Arabic lineage never runs through an adoptive or foster father. */
    private function father(Individual $person): Individual|null
    {
        foreach ($person->facts(['FAMC']) as $fact) {
            $family = $fact->target();

            if ($family instanceof Family && !in_array(strtoupper($fact->attribute('PEDI')), self::NOT_BY_BIRTH, true)) {
                return $family->husband();
            }
        }

        return null;
    }

    private function visibleFather(Individual $person): Individual|null
    {
        $father = $this->father($person);

        return $father instanceof Individual && $father->canShowName() ? $father : null;
    }

    /** Given names without the marks webtrees uses for an unknown name. */
    private static function given(Individual $person): string
    {
        $name  = $person->getAllNames()[$person->getPrimaryName()] ?? [];
        $given = trim((string) ($name['givn'] ?? ''));

        return $given === Individual::PRAENOMEN_NESCIO ? '' : $given;
    }

    private function surname(Individual $person): string
    {
        $name    = $person->getAllNames()[$person->getPrimaryName()] ?? [];
        $surname = trim((string) ($name['surname'] ?? ''));

        return $surname === Individual::NOMEN_NESCIO ? '' : $surname;
    }
}
