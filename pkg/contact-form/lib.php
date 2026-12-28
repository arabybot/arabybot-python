<?php
/**
 * A contact form for any website that runs PHP: Akismet decides what is spam, the rest reaches you on WhatsApp.
 * Version 1.0.0, MIT licence, https://arabybot.com/integrations/contact-form
 *
 * This folder belongs outside the public folder of the site. It needs PHP 7.4 or later with curl, json and mbstring.
 */

namespace ArabyBot\ContactForm;

const VERSION = '1.0.0';

final class Config
{
    /** @var array<string,mixed> */
    private $v;
    /** @var string */
    public $home;

    public function __construct(string $home)
    {
        $file = $home . '/config.php';
        if (!is_file($file)) {
            throw new \RuntimeException('config.php is missing: copy config.sample.php to config.php and fill it in');
        }
        $own = require $file;
        $this->home = $home;
        $this->v = array_replace([
            'site' => '', 'form_url' => '', 'form_name' => 'contact', 'language' => 'en', 'thanks_url' => '',
            'required' => ['name', 'message'], 'text_fields' => ['phone'], 'choice_fields' => [], 'honeypot' => 'company_fax',
            'max_length' => 5000, 'per_visitor_per_hour' => 5, 'client_ip_header' => '',
            'discard_blatant_spam' => true, 'keep_days' => 180, 'keep_spam_days' => 30,
            'whatsapp_key' => '', 'whatsapp_to' => [], 'whatsapp_template' => 'new_form', 'whatsapp_language' => 'en', 'whatsapp_per_hour' => 30,
            'mail_to' => '', 'mail_from' => '', 'password_hash' => '', 'data' => $home . '/data',
            'akismet_url' => 'https://rest.akismet.com', 'whatsapp_url' => 'https://app.arabybot.com',
        ], is_array($own) ? $own : []);
        if (!preg_match('~^https?://[^/\s]+~i', (string) $this->v['site'])) {
            throw new \RuntimeException("'site' in config.php must be the full address of the site, with https://");
        }
        if ($this->v['form_url'] === '') {
            $this->v['form_url'] = $this->v['site'];
        }
    }

    /** @return mixed */
    public function get(string $name)
    {
        return $this->v[$name];
    }
}

/** Every message is one file, so there is no database to set up and nothing to repair. */
final class Store
{
    /** @var string */
    private $dir;

    public function __construct(string $dir)
    {
        $this->dir = $dir;
        if (!is_dir($dir . '/messages') && !@mkdir($dir . '/messages', 0700, true) && !is_dir($dir . '/messages')) {
            throw new \RuntimeException("cannot create the folder $dir: PHP needs the right to write there");
        }
        if (!is_file($dir . '/.htaccess')) {
            @file_put_contents($dir . '/.htaccess', "Require all denied\n"); // in case the folder ends up inside the public one
        }
    }

    public static function id(): string
    {
        return gmdate('Ymd-His') . '-' . bin2hex(random_bytes(6));
    }

    private function path(string $id): string
    {
        if (!preg_match('/^\d{8}-\d{6}-[0-9a-f]{12}$/D', $id)) {
            throw new \InvalidArgumentException('not a message number');
        }
        return $this->dir . '/messages/' . $id . '.json';
    }

    /** @param array<string,mixed> $m */
    public function save(array $m): void
    {
        $this->write($this->path($m['id']), $m);
    }

    /** @return array<string,mixed>|null */
    public function load(string $id): ?array
    {
        $s = @file_get_contents($this->path($id));
        $m = $s === false ? null : json_decode($s, true);
        return is_array($m) ? $m : null;
    }

    public function delete(string $id): void
    {
        @unlink($this->path($id));
    }

    /** @return list<array<string,mixed>> newest first */
    public function all(): array
    {
        $out = [];
        foreach (array_reverse(glob($this->dir . '/messages/*.json') ?: []) as $f) {
            $m = $this->load(basename($f, '.json'));
            if ($m !== null) {
                $out[] = $m;
            }
        }
        return $out;
    }

    /** Runs $do while no other request touches the same thing. @return mixed */
    public function locked(string $what, callable $do)
    {
        $h = fopen($this->dir . '/' . preg_replace('/[^a-z0-9-]/', '', $what) . '.lock', 'c');
        if ($h === false || !flock($h, LOCK_EX)) {
            throw new \RuntimeException('cannot lock ' . $what);
        }
        try {
            return $do();
        } finally {
            flock($h, LOCK_UN);
            fclose($h);
        }
    }

    /** Counts events: true while fewer than $max happened under this name in the last $seconds. */
    public function room(string $name, int $max, int $seconds, bool $count = true): bool
    {
        return $this->locked('counters', function () use ($name, $max, $seconds, $count): bool {
            $all = $this->read('counters');
            $now = time();
            foreach ($all as $k => $times) {
                $all[$k] = array_values(array_filter((array) $times, static function ($t) use ($now): bool {
                    return $t > $now - 86400;
                }));
                if (!$all[$k]) {
                    unset($all[$k]);
                }
            }
            $mine = array_filter($all[$name] ?? [], static function ($t) use ($now, $seconds): bool {
                return $t > $now - $seconds;
            });
            $free = count($mine) < $max;
            if ($free && $count) {
                $all[$name][] = $now;
            }
            $this->write($this->dir . '/counters.json', $all);
            return $free;
        });
    }

    /** @return array<string,mixed> */
    public function read(string $name): array
    {
        $a = json_decode((string) @file_get_contents($this->dir . '/' . $name . '.json'), true);
        return is_array($a) ? $a : [];
    }

    /** @param array<string,mixed> $value */
    public function put(string $name, array $value): void
    {
        $this->write($this->dir . '/' . $name . '.json', $value);
    }

    /** @param array<string,mixed> $value */
    private function write(string $file, array $value): void
    {
        $tmp = $file . '.' . bin2hex(random_bytes(4)) . '.tmp';
        $json = json_encode($value, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
        if ($json === false || @file_put_contents($tmp, $json) !== strlen($json)) {
            @unlink($tmp);
            throw new \RuntimeException('cannot write in ' . $this->dir);
        }
        chmod($tmp, 0600);
        rename($tmp, $file); // the old file or the new one, never half of it
    }
}

final class Http
{
    /**
     * @param string|array<string,mixed> $body
     * @param list<string> $headers
     * @return array{0:int,1:string,2:array<string,string>} status (0 = no answer), body, headers with small letters
     */
    public static function post(string $url, $body, array $headers, int $timeout): array
    {
        $got = [];
        $c = curl_init($url);
        curl_setopt_array($c, [
            CURLOPT_POST => true, CURLOPT_POSTFIELDS => is_array($body) ? http_build_query($body) : $body,
            CURLOPT_HTTPHEADER => $headers, CURLOPT_RETURNTRANSFER => true, CURLOPT_CONNECTTIMEOUT => 5, CURLOPT_TIMEOUT => $timeout,
            CURLOPT_FOLLOWLOCATION => false,
            CURLOPT_HEADERFUNCTION => static function ($c, string $line) use (&$got): int {
                $p = explode(':', $line, 2);
                if (count($p) === 2) {
                    $got[strtolower(trim($p[0]))] = trim($p[1]);
                }
                return strlen($line);
            },
        ]);
        $r = curl_exec($c);
        $status = $r === false ? 0 : (int) curl_getinfo($c, CURLINFO_RESPONSE_CODE);
        return [$status, is_string($r) ? $r : '', $got];
    }
}

/** https://akismet.com/developers/ */
final class Akismet
{
    /** @var string */
    private $url;
    /** @var string */
    private $key;
    /** @var string */
    private $blog;

    public function __construct(string $url, string $key, string $blog)
    {
        $this->url = rtrim($url, '/');
        $this->key = $key;
        $this->blog = $blog;
    }

    /** @param array<string,mixed> $fields @return array{0:int,1:string,2:array<string,string>} */
    private function call(string $path, array $fields): array
    {
        return Http::post($this->url . $path, ['api_key' => $this->key, 'blog' => $this->blog] + $fields, [
            'Content-Type: application/x-www-form-urlencoded; charset=UTF-8',
            'User-Agent: ContactFormWhatsApp/' . VERSION . ' | Akismet/1.1',
        ], 10);
    }

    /** Null when the key is good, otherwise what is wrong with it. */
    public function wrongKey(): ?string
    {
        [$status, $body, $h] = $this->call('/1.1/verify-key', []);
        if ($status === 200 && trim($body) === 'valid') {
            return null;
        }
        if ($status === 200 && trim($body) === 'invalid') {
            return $h['x-akismet-debug-help'] ?? 'Akismet does not know this key';
        }
        return 'Akismet did not answer, the key was not checked';
    }

    /**
     * Akismet answers "true", "false" or an error, and an error also comes with status 200.
     * Anything that is not one of the two words is no verdict: it counts neither as spam nor as a clean message.
     *
     * @param array<string,mixed> $request
     * @return array{verdict:string,again:int,help:string} verdict: spam, blatant, clean or none
     */
    public function check(array $request): array
    {
        [$status, $body, $h] = $this->call('/1.1/comment-check', $request);
        $body = trim($body);
        if ($status === 200 && $body === 'true') {
            return ['verdict' => ($h['x-akismet-pro-tip'] ?? '') === 'discard' ? 'blatant' : 'spam', 'again' => 0, 'help' => ''];
        }
        if ($status === 200 && $body === 'false') {
            return ['verdict' => 'clean', 'again' => max(0, (int) ($h['x-akismet-recheck-after'] ?? 0)), 'help' => ''];
        }
        $help = $h['x-akismet-debug-help'] ?? $h['x-akismet-alert-msg'] ?? ($status ? "status $status" : 'no answer');
        return ['verdict' => 'none', 'again' => 0, 'help' => mb_substr($help, 0, 200)];
    }

    /** Missed spam ('spam') or a real message that was held ('ham'): the first request goes back unchanged. @param array<string,mixed> $request */
    public function report(string $what, array $request): bool
    {
        [$status, $body] = $this->call($what === 'spam' ? '/1.1/submit-spam' : '/1.1/submit-ham', $request);
        return $status === 200 && strpos($body, 'Thanks') === 0;
    }
}

final class App
{
    /** @var Config */
    public $config;
    /** @var Store */
    public $store;

    public function __construct(string $home)
    {
        $this->config = new Config($home);
        $this->store = new Store($this->config->get('data'));
    }

    public function key(): string
    {
        return (string) ($this->store->read('settings')['akismet_key'] ?? '');
    }

    public function akismet(?string $key = null): Akismet
    {
        return new Akismet($this->config->get('akismet_url'), $key ?? $this->key(), $this->config->get('site'));
    }

    /** Checks the key when it is entered, and only then. Null when it was saved. */
    public function saveKey(string $key): ?string
    {
        $key = trim($key);
        if ($key === '') {
            $this->store->put('settings', array_diff_key($this->store->read('settings'), ['akismet_key' => 1]));
            return null;
        }
        if (!preg_match('/^[A-Za-z0-9]{6,64}$/D', $key)) {
            return 'This does not look like an Akismet key';
        }
        $wrong = $this->akismet($key)->wrongKey();
        if ($wrong === null) {
            $this->store->put('settings', ['akismet_key' => $key] + $this->store->read('settings'));
        }
        return $wrong;
    }

    // ---- receiving -------------------------------------------------------------------------------------------------

    /** @param array<string,mixed> $server */
    public function visitorIp(array $server): string
    {
        $h = (string) $this->config->get('client_ip_header');
        $ip = $h !== '' ? trim(explode(',', (string) ($server['HTTP_' . strtoupper(strtr($h, '-', '_'))] ?? ''))[0]) : '';
        return filter_var($ip, FILTER_VALIDATE_IP) ? $ip : (string) ($server['REMOTE_ADDR'] ?? '');
    }

    /** @param mixed $v */
    private function clean($v, bool $lines): string
    {
        $v = is_string($v) ? $v : '';
        if (!mb_check_encoding($v, 'UTF-8')) {
            $v = mb_convert_encoding($v, 'UTF-8', 'UTF-8');
        }
        $v = str_replace(["\r\n", "\r"], "\n", $v);
        $v = (string) preg_replace($lines ? '/[^\P{Cc}\n\t]/u' : '/\p{Cc}+/u', $lines ? '' : ' ', $v);
        return trim(mb_substr($v, 0, $lines ? (int) $this->config->get('max_length') : 300));
    }

    /**
     * Takes one submission. Returns the message and a list of wrong fields; the message is saved when the list is empty.
     *
     * @param array<string,mixed> $post
     * @param array<string,mixed> $server
     * @return array{0:array<string,mixed>|null,1:list<string>}
     */
    public function receive(array $post, array $server): array
    {
        $c = $this->config;
        $typed = array_values(array_unique(array_merge(['name', 'email', 'message'], $c->get('text_fields'))));
        $fields = [];
        foreach (array_merge($typed, $c->get('choice_fields')) as $f) {
            $value = $this->clean($post[$f] ?? $post[strtr($f, ' .', '__')] ?? '', $f === 'message'); // PHP writes _ for a space or a dot in a name
            if ($value !== '') {
                $fields[$f] = $value;
            }
        }
        $wrong = [];
        foreach ($c->get('required') as $f) {
            if (!isset($fields[$f])) {
                $wrong[] = $f;
            }
        }
        if (isset($fields['email']) && !filter_var($fields['email'], FILTER_VALIDATE_EMAIL)) {
            $wrong[] = 'email';
        }
        if (isset($fields['phone']) && !preg_match('/^[+(]?[\d٠-٩۰-۹][\d٠-٩۰-۹\s().\/-]{5,24}$/uD', $fields['phone'])) {
            $wrong[] = 'phone';
        }
        if (!isset($fields['email']) && !isset($fields['phone'])) {
            $wrong[] = in_array('phone', $c->get('text_fields'), true) ? 'phone' : 'email'; // otherwise nobody can answer
        }
        if ($wrong) {
            return [null, array_values(array_unique($wrong))];
        }

        $page = (string) $c->get('form_url');
        $from = (string) ($server['HTTP_REFERER'] ?? '');
        if ($from !== '' && parse_url($from, PHP_URL_HOST) === parse_url($page, PHP_URL_HOST)) {
            $page = explode('#', $from)[0]; // the page of this site that holds the form
        }
        $request = [
            'user_ip' => $this->visitorIp($server), 'user_agent' => (string) ($server['HTTP_USER_AGENT'] ?? ''), 'referrer' => $from,
            'permalink' => $page, 'comment_type' => 'contact-form', 'comment_author' => $fields['name'] ?? '',
            'comment_author_email' => $fields['email'] ?? '', 'comment_content' => $fields['message'] ?? '',
            'comment_date_gmt' => gmdate('Y-m-d\TH:i:s\Z'), 'blog_lang' => (string) $c->get('language'), 'blog_charset' => 'UTF-8',
        ];
        foreach ($typed as $f) { // what the visitor typed, and nothing that was picked from a list
            if (!in_array($f, ['name', 'email', 'message'], true) && isset($fields[$f])) {
                $request['contact_form_field_' . trim((string) preg_replace('/[^a-z0-9]+/', '_', strtolower($f)), '_')] = $fields[$f];
            }
        }
        foreach (['HTTP_ACCEPT', 'HTTP_ACCEPT_LANGUAGE', 'HTTP_ACCEPT_ENCODING'] as $h) {
            $request[$h] = (string) ($server[$h] ?? '');
        }
        $request = array_filter($request, static function ($v): bool {
            return $v !== ''; // a field that does not apply is left out, not sent empty
        });
        $trap = (string) $c->get('honeypot');
        if ($trap !== '') {
            $request += ['honeypot_field_name' => $trap, $trap => $this->clean($post[$trap] ?? '', false)];
        }
        $m = [
            'id' => Store::id(), 'at' => time(), 'fields' => $fields, 'state' => 'new', 'verdict' => 'waiting', 'help' => '',
            'trap' => $trap !== '' && $request[$trap] !== '', 'again_at' => 0, 'reported' => '', 'sent' => '', 'request' => $request,
        ];
        $this->store->save($m); // first of all, so that no fault after this line can lose it
        return [$m, []];
    }

    // ---- judging and sending ---------------------------------------------------------------------------------------

    public function process(string $id, bool $again = false): void
    {
        $this->store->locked('work-' . substr($id, -1), function () use ($id, $again): void {
            $m = $this->store->load($id);
            if ($m === null || ($m['verdict'] !== 'waiting' && !($again && $m['again_at'] > 0)) || $m['reported'] !== '') {
                return;
            }
            if ($this->key() === '') { // no Akismet key: only the hidden field decides
                $r = ['verdict' => $m['trap'] ? 'spam' : 'none', 'again' => 0, 'help' => 'no Akismet key is set'];
            } else {
                $r = $this->akismet()->check($m['request'] + ($again ? ['recheck_reason' => 'recheck'] : []));
                if ($r['verdict'] === 'none') {
                    $r['again'] = $m['at'] > time() - 86400 ? 900 : 0; // no verdict: deliver, and ask again for a day
                    error_log('contact-form: Akismet gave no verdict: ' . $r['help']);
                }
            }
            if ($r['verdict'] === 'blatant' && $m['sent'] === '' && $this->config->get('discard_blatant_spam')) {
                $this->store->delete($id);
                return;
            }
            $m['verdict'] = $r['verdict'];
            $m['help'] = $r['help'];
            $m['again_at'] = $r['again'] > 0 && !($again && $r['verdict'] === 'clean') ? time() + $r['again'] : 0;
            $m['state'] = in_array($r['verdict'], ['spam', 'blatant'], true) ? 'held' : 'new';
            $this->store->save($m);
            if ($m['state'] === 'new') {
                $this->deliver($m);
            }
        });
    }

    /** @param array<string,mixed> $m */
    private function deliver(array $m): void
    {
        if ($m['sent'] !== '') {
            return;
        }
        $done = [];
        if ($this->config->get('mail_to') !== '') {
            $done[] = $this->mail($m) ? 'mail' : 'mail failed';
        }
        $to = (array) $this->config->get('whatsapp_to');
        if ($this->config->get('whatsapp_key') !== '' && $to) {
            if ($this->store->room('whatsapp', (int) $this->config->get('whatsapp_per_hour'), 3600)) {
                foreach ($to as $n) {
                    $done[] = $this->whatsapp($m, (string) $n);
                }
            } else {
                $done[] = 'whatsapp: over the hourly limit';
            }
        }
        $m['sent'] = $done ? implode(', ', $done) : 'nowhere, no WhatsApp or mail is set';
        $this->store->save($m);
    }

    /** @param array<string,mixed> $m */
    public function whatsapp(array $m, string $to): string
    {
        $parts = [];
        foreach ($m['fields'] as $k => $v) {
            $parts[] = $k . ': ' . trim((string) preg_replace('/\s+/u', ' ', $v)); // a template variable takes no line breaks
        }
        $text = implode(' · ', $parts);
        $text = mb_strlen($text) > 700 ? mb_substr($text, 0, 699) . '…' : $text;
        $body = (string) json_encode([
            'to' => preg_replace('/\D+/', '', $to), 'template' => $this->config->get('whatsapp_template'), 'language' => $this->config->get('whatsapp_language'),
            'variables' => [$this->config->get('form_name'), $text], 'reference' => 'form-' . $m['id'] . '-' . substr(hash('sha256', $to), 0, 8),
        ], JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
        for ($try = 1; ; $try++) {
            [$status, $answer] = Http::post(rtrim($this->config->get('whatsapp_url'), '/') . '/api/v1/messages/template', $body, [
                'Content-Type: application/json', 'Authorization: Bearer ' . $this->config->get('whatsapp_key'),
            ], 15);
            $a = json_decode($answer, true);
            if ($status === 200 && is_array($a) && ($a['success'] ?? false) === true) {
                return 'whatsapp';
            }
            // The same reference is never delivered twice, so asking again is safe when there was no answer or a busy one.
            if ($try >= 3 || !($status === 0 || $status === 429 || $status >= 500)) {
                $code = is_array($a) && isset($a['error_code']) ? (string) $a['error_code'] : "status $status";
                error_log('contact-form: WhatsApp message not sent: ' . $code);
                return 'whatsapp failed (' . mb_substr($code, 0, 60) . ')';
            }
            usleep(400000 * $try);
        }
    }

    /** @param array<string,mixed> $m */
    private function mail(array $m): bool
    {
        $lines = [];
        foreach ($m['fields'] as $k => $v) {
            $lines[] = $k . ': ' . $v;
        }
        $h = ['MIME-Version' => '1.0', 'Content-Type' => 'text/plain; charset=UTF-8', 'Content-Transfer-Encoding' => 'base64'];
        if ($this->config->get('mail_from') !== '') {
            $h['From'] = $this->config->get('mail_from');
        }
        if (isset($m['fields']['email'])) {
            $h['Reply-To'] = $m['fields']['email']; // checked in receive(), and has no line breaks
        }
        $subject = '=?UTF-8?B?' . base64_encode($this->config->get('form_name') . ': ' . mb_substr($m['fields']['name'] ?? '', 0, 40)) . '?=';
        return @mail($this->config->get('mail_to'), $subject, chunk_split(base64_encode(implode("\n\n", $lines))), $h);
    }

    // ---- the owner's side ------------------------------------------------------------------------------------------

    /** The owner says what a message really is. Akismet hears about it once, and a freed message is delivered. */
    public function mark(string $id, bool $spam): string
    {
        return $this->store->locked('work-' . substr($id, -1), function () use ($id, $spam): string {
            $m = $this->store->load($id);
            if ($m === null) {
                return 'gone';
            }
            $word = $spam ? 'spam' : 'ham';
            $told = true;
            if ($m['reported'] !== $word && $this->key() !== '') {
                $told = $this->akismet()->report($word, $m['request']);
            }
            if ($told && $this->key() !== '') {
                $m['reported'] = $word;
            }
            $m['state'] = $spam ? 'held' : 'new';
            $m['again_at'] = 0;
            $this->store->save($m);
            if (!$spam) {
                $this->deliver($m);
            }
            return $told ? 'ok' : 'not told';
        });
    }

    /** What has to be asked again, and what is too old to keep. Runs from cron, and now and then by itself. @return array{0:int,1:int} */
    public function chores(): array
    {
        $asked = $gone = 0;
        foreach ($this->store->all() as $m) {
            $days = (int) $this->config->get($m['state'] === 'held' ? 'keep_spam_days' : 'keep_days');
            if ($days > 0 && $m['at'] < time() - $days * 86400) {
                $this->store->delete($m['id']);
                $gone++;
            } elseif ($m['verdict'] === 'waiting' && $m['at'] < time() - 120) {
                $this->process($m['id']); // the request that took it was cut off
                $asked++;
            } elseif ($m['again_at'] > 0 && $m['again_at'] <= time()) {
                $this->process($m['id'], true);
                $asked++;
            }
        }
        return [$asked, $gone];
    }
}
