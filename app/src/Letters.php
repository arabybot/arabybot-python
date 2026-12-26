<?php

declare(strict_types=1);

namespace ArabyHost\DomainWatch;

/** Writes the app's messages and hands them to the mail server. */
class Letters
{
    public function __construct(private Links $links, private string $from, private string $handle) {}

    public function confirm(array $shop, Words $words): void
    {
        $v = ['shop' => self::called($shop)];
        $this->send($shop, $words, $words->say('letter', 'confirm_subject', $v), [$words->say('letter', 'confirm', $v)], [], $words->say('letter', 'confirm_button'), $this->links->make('confirm', $shop['shop'], $shop['email']), false);
    }

    /** @param  list<array>  $domains  the shop's rows with their last result */
    public function started(array $shop, Words $words, array $domains): void
    {
        $lines = [];
        foreach ($domains as $domain) {
            if ($domain['result'] !== null) {
                $lines[] = [Name::show($domain['name']), $domain['result']['ends'] === null ? $words->say('ui', 'not_published') : $words->date($domain['result']['ends'])];
            }
        }
        $this->send($shop, $words, $words->say('letter', 'on_subject', ['shop' => self::called($shop)]), [$words->say('letter', 'on')], $lines, $words->say('letter', 'open'), $this->app($shop['shop']), true);
    }

    /** @param  array<string, list<array{kind: string, v: array}>>  $news  by domain */
    public function news(array $shop, Words $words, array $news): void
    {
        $texts = [];
        foreach ($news as $some) {
            foreach ($some as $one) {
                $texts[] = $one['kind'] === 'found' ? implode('. ', array_map(static fn (string $t): string => rtrim($t, '.'), $words->finding($one['v']))).'.' : $words->say('news', $one['kind'], $one['v']);
                if (($one['v']['records'] ?? []) !== []) {
                    $texts[] = $one['v']['records'];
                }
            }
        }
        $subject = count($news) === 1 ? $words->say('letter', 'news_subject', ['name' => array_key_first($news)]) : $words->say('letter', 'news_more', ['n' => count($news)]);
        $this->send($shop, $words, $subject, $texts, [], $words->say('letter', 'open'), $this->app($shop['shop']), true);
    }

    public function app(string $shop): string
    {
        return 'https://admin.shopify.com/store/'.substr($shop, 0, -strlen('.myshopify.com')).'/apps/'.$this->handle;
    }

    public static function called(array $shop): string
    {
        return $shop['name'] !== '' ? $shop['name'] : $shop['shop'];
    }

    /** @param  list<string|list<array{string, string, string}>>  $texts  sentences, and DNS records to set */
    private function send(array $shop, Words $words, string $subject, array $texts, array $lines, string $button, string $link, bool $stop): void
    {
        $why = $words->say('letter', 'why', ['shop' => self::called($shop)]);
        $end = $stop ? $this->links->make('stop', $shop['shop'], $shop['email']) : null;
        $plain = implode("\n\n", array_map(static fn (string|array $text): string => is_string($text) ? $text : implode("\n", array_map(static fn (array $record): string => '  '.implode('  ', $record), $text)), $texts))."\n\n";
        foreach ($lines as [$name, $date]) {
            $plain .= $name.': '.$date."\n";
        }
        $plain .= ($lines === [] ? '' : "\n").$button.': '.$link."\n\n".($stop ? $why."\n".$words->say('letter', 'stop').': '.$end."\n" : '');
        $this->hand($shop['email'], $subject, $plain, $this->page($words, $subject, $texts, $lines, $button, $link, $stop ? $why : null, $end), $end);
    }

    public function page(Words $words, string $subject, array $texts, array $lines, string $button, string $link, ?string $why, ?string $end): string
    {
        $e = static fn (string $text): string => htmlspecialchars($text, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
        $way = $words->rtl() ? 'rtl' : 'ltr';
        $side = $words->rtl() ? 'right' : 'left';
        $font = "font-family:-apple-system,'Segoe UI',Tahoma,Arial,sans-serif";
        $body = '';
        foreach ($texts as $text) {
            if (is_array($text)) {
                $body .= '<table role="presentation" cellpadding="0" cellspacing="0" dir="ltr" style="margin:0 0 16px;background:#f7f7f7;border-radius:8px">';
                foreach ($text as $record) {
                    $body .= '<tr>'.implode('', array_map(static fn (string $part): string => '<td style="padding:8px 12px;font-family:Consolas,Menlo,monospace;font-size:14px;color:#303030;word-break:break-all;text-align:left">'.$e($part).'</td>', $record)).'</tr>';
                }
                $body .= '</table>';

                continue;
            }
            $body .= '<p style="margin:0 0 16px;font-size:16px;line-height:1.6;color:#303030">'.$e($text).'</p>';
        }
        foreach ($lines as $i => [$name, $date]) {
            $body .= ($i === 0 ? '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 24px;border-top:1px solid #e3e3e3">' : '')
                .'<tr><td style="padding:10px 0;border-bottom:1px solid #e3e3e3;font-size:15px;color:#303030"><span dir="ltr">'.$e($name).'</span></td><td align="'.($words->rtl() ? 'left' : 'right').'" style="padding:10px 0;border-bottom:1px solid #e3e3e3;font-size:15px;color:#616161">'.$e($date).'</td></tr>'
                .($i === count($lines) - 1 ? '</table>' : '');
        }

        return '<!doctype html><html lang="'.$words->language.'" dir="'.$way.'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>'.$e($subject).'</title></head>'
            .'<body style="margin:0;background:#f1f1f1;'.$font.'"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" dir="'.$way.'"><tr><td align="center" style="padding:32px 16px">'
            .'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:12px"><tr><td align="'.$side.'" style="padding:32px;text-align:'.$side.'">'
            .'<h1 style="margin:0 0 16px;font-size:20px;line-height:1.4;color:#303030">'.$e($subject).'</h1>'.$body
            .'<p style="margin:0"><a href="'.$e($link).'" style="display:inline-block;padding:12px 20px;border-radius:8px;background:#303030;color:#ffffff;font-size:15px;font-weight:600;text-decoration:none">'.$e($button).'</a></p>'
            .'</td></tr></table>'
            .($why === null ? '' : '<p style="max-width:560px;margin:16px auto 0;font-size:13px;line-height:1.6;color:#616161;text-align:'.$side.'">'.$e($why).' <a href="'.$e((string) $end).'" style="color:#616161">'.$e($words->say('letter', 'stop')).'</a></p>')
            .'</td></tr></table></body></html>';
    }

    protected function hand(string $to, string $subject, string $plain, string $html, ?string $stop): void
    {
        $line = bin2hex(random_bytes(12));
        $headers = ['From' => 'ArabyHost Domain Watch <'.$this->from.'>', 'MIME-Version' => '1.0', 'Content-Type' => 'multipart/alternative; boundary="'.$line.'"', 'Auto-Submitted' => 'auto-generated'];
        if ($stop !== null) {
            $headers += ['List-Unsubscribe' => '<'.$stop.'>', 'List-Unsubscribe-Post' => 'List-Unsubscribe=One-Click'];
        }
        $part = static fn (string $type, string $text): string => "--$line\r\nContent-Type: $type; charset=utf-8\r\nContent-Transfer-Encoding: base64\r\n\r\n".chunk_split(base64_encode($text));
        $subject = trim(preg_replace('/[\r\n]+/', ' ', $subject));
        if (! mail($to, mb_encode_mimeheader($subject, 'UTF-8', 'B', "\r\n"), $part('text/plain', $plain).$part('text/html', $html)."--$line--\r\n", $headers, '-f'.$this->from)) {
            throw new \RuntimeException('The mail server refused a message.');
        }
    }
}
