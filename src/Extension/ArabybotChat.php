<?php

/**
 * @package    ArabyBot Chat for WhatsApp
 * @copyright  (C) 2026 ArabyBot <https://arabybot.com>
 * @license    GNU General Public License version 2 or later; see LICENSE
 */

namespace ArabyBot\Plugin\System\ArabybotChat\Extension;

use ArabyBot\Plugin\System\ArabybotChat\Support\Color;
use ArabyBot\Plugin\System\ArabybotChat\Support\Hours;
use ArabyBot\Plugin\System\ArabybotChat\Support\Limit;
use ArabyBot\Plugin\System\ArabybotChat\Support\Sender;
use ArabyBot\Plugin\System\ArabybotChat\Support\Text;
use Joomla\CMS\Application\CMSApplicationInterface;
use Joomla\CMS\Event\Contact\SubmitContactEvent;
use Joomla\CMS\Language\Text as Translate;
use Joomla\CMS\Log\Log;
use Joomla\CMS\Plugin\CMSPlugin;
use Joomla\CMS\Uri\Uri;
use Joomla\Event\SubscriberInterface;

\defined('_JEXEC') or die;

/**
 * A button that opens a WhatsApp chat with the site's owner, and a WhatsApp message to them for each contact form.
 */
final class ArabybotChat extends CMSPlugin implements SubscriberInterface
{
    private const DAYS = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'];

    /** WhatsApp's mark, from Simple Icons (CC0). */
    private const ICON = 'M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z';

    /** The button of this page, made while the head is written; it needs the page's title and its style sheet. */
    private string $button = '';

    public static function getSubscribedEvents(): array
    {
        return [
            'onBeforeCompileHead' => 'makeButton',
            'onAfterRender'       => 'addButton',
            'onSubmitContact'     => 'tellOwner',
        ];
    }

    // The button

    public function makeButton(): void
    {
        $app      = $this->getApplication();
        $document = $app->isClient('site') ? $app->getDocument() : null;

        if ($document?->getType() !== 'html' || $app->getInput()->getCmd('tmpl') === 'component' || !$this->isWanted($app)) {
            return;
        }

        $this->loadLanguage();
        $this->button = $this->button($document->getTitle(), $app->getLanguage()->isRtl());

        if ($this->button !== '') {
            $document->getWebAssetManager()->registerAndUseStyle('plg_system_arabybotchat.button', 'plg_system_arabybotchat/button.css', ['version' => 'auto']);
        }
    }

    public function addButton(): void
    {
        if ($this->button === '') {
            return;
        }

        $app  = $this->getApplication();
        $body = $app->getBody();
        $end  = strripos($body, '</body>');

        if ($end !== false) {
            $app->setBody(substr_replace($body, $this->button . "\n", $end, 0));
        }
    }

    /** False on the menu items the owner took out. */
    private function isWanted(CMSApplicationInterface $app): bool
    {
        return !\in_array($app->getInput()->getInt('Itemid', 0), $this->chosen('without'), true);
    }

    /** The numbers ticked in a setting. Joomla keeps a list after the first save, and the manifest's "1,2,3" before it. @return int[] */
    private function chosen(string $setting): array
    {
        $kept = $this->params->get($setting, []);

        return array_values(array_filter(array_map('intval', \is_string($kept) ? explode(',', $kept) : (array) $kept)));
    }

    private function button(string $title, bool $rtl): string
    {
        $number  = Text::phone((string) $this->params->get('number', ''));
        $hours   = (new Hours($this->chosen('days') ?: range(1, 7), (string) $this->params->get('opens', ''), (string) $this->params->get('closes', '')))
            ->now(new \DateTimeImmutable('now', new \DateTimeZone((string) $this->getApplication()->get('offset', 'UTC'))));
        $outside = $this->params->get('outside', 'note');

        if ($number === null || (!$hours['open'] && $outside === 'hide')) {
            return '';
        }

        $message = strtr($this->written('message'), ['{title}' => $title, '{url}' => Uri::current()]);
        $color   = Color::read((string) $this->params->get('color', ''));
        $side    = $this->params->get('side', 'auto');
        $side    = \in_array($side, ['left', 'right'], true) ? $side : ($rtl ? 'left' : 'right');
        $note    = '';

        if (!$hours['open'] && $outside === 'note' && $hours['next'] !== null) {
            $opens = Translate::_(self::DAYS[$hours['next']['day'] - 1]) . ' ' . $hours['next']['time'];
            $note  = '<small>' . self::escape(str_replace('{opens}', $opens, $this->written('note'))) . '</small>';
        }

        return '<a class="arabybot-chat arabybot-chat-' . $side . '" href="https://wa.me/' . $number . '?text=' . rawurlencode($message) . '"'
            . ' target="_blank" rel="noopener nofollow" style="background:' . $color . ';color:' . Color::textOn($color) . '">'
            . '<svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true" focusable="false"><path d="' . self::ICON . '"/></svg>'
            . '<span><b>' . self::escape($this->written('label')) . '</b>' . $note . '</span></a>';
    }

    /** What the owner wrote, which may be the name of a language override, or our words in the page's language. */
    private function written(string $setting): string
    {
        $own = trim((string) $this->params->get($setting, ''));

        return Translate::_($own !== '' ? $own : 'PLG_SYSTEM_ARABYBOTCHAT_DEFAULT_' . strtoupper($setting));
    }

    private static function escape(string $text): string
    {
        return htmlspecialchars($text, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    }

    // The contact form

    /** A message that does not go is written in the log. The form goes on either way: the visitor did their part. */
    public function tellOwner(SubmitContactEvent $event): void
    {
        if (!$this->params->get('alerts', 0)) {
            return;
        }

        try {
            $data   = $event->getData();
            $to     = Text::phones((string) $this->params->get('to', ''));
            $sender = new Sender($this->params);
            $limit  = new Limit(JPATH_ADMINISTRATOR . '/cache/plg_system_arabybotchat/sent.json', max(1, (int) $this->params->get('per_hour', 60)));

            if ($to === []) {
                $this->log('There is no full phone number to write to in the settings.');
            }

            foreach ($to as $phone) {
                $problem = $limit->refuse() ?: $sender->send($phone, [Text::line((string) ($data['contact_name'] ?? '')), Text::line($this->summary($data))]);

                if ($problem !== '') {
                    $this->log('The message to ' . Text::mask($phone) . ' was not sent. ' . $problem);
                }
            }
        } catch (\Throwable $e) {
            $this->log(\get_class($e) . ' in ' . basename($e->getFile()) . ':' . $e->getLine());
        }
    }

    /** "nour@example.com · Delivery · Do you deliver on Friday?" and the site's own extra fields. */
    private function summary(array $data): string
    {
        $parts = [$data['contact_email'] ?? '', $data['contact_subject'] ?? '', $data['contact_message'] ?? ''];

        foreach ((array) ($data['com_fields'] ?? []) as $name => $value) {
            $value   = implode(', ', array_filter((array) $value, 'is_scalar'));
            $parts[] = $value === '' ? '' : $name . ': ' . $value;
        }

        return implode(' · ', array_filter(array_map(static fn ($part) => trim((string) $part), $parts), static fn ($part) => $part !== ''));
    }

    private function log(string $line): void
    {
        Log::addLogger(['text_file' => 'plg_system_arabybotchat.php'], Log::ALL, ['plg_system_arabybotchat']);
        Log::add($line, Log::ERROR, 'plg_system_arabybotchat');
    }
}
