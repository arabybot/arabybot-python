/**
 * The store: its settings, its orders and the queue of messages. A checkout is never slowed down or broken by WhatsApp: the
 * order writes a line in the queue, and the message leaves after the page has been answered.
 */
class Shop
{
	const VERSION = '1.0.0';
	/** The settings' name in OpenCart */
	const CODE = 'module_arabybot_whatsapp';
	/** After this many hours a message is too old to be useful. */
	const HOURS = 36;
	const ATTEMPTS = 12;
	/** What can be written in a template's places */
	const FIELDS = array('customer', 'number', 'store', 'total', 'payment', 'shipping', 'products', 'status', 'note', 'city', 'phone');
	/** The four messages, and what goes in their places when the ready texts are used */
	const MESSAGES = array(
		'order'  => array('customer', 'number', 'store', 'total', 'payment'),
		'status' => array('customer', 'number', 'store', 'status'),
		'note'   => array('customer', 'number', 'store', 'status', 'note'),
		'owner'  => array('number', 'store', 'total', 'payment', 'products'),
	);

	/** @var object */
	private $registry;
	/** @var object */
	private $db;
	/** @var bool	The end of this request sends the queue */
	private static $waiting = false;

	/**
	 * @param	object	$registry	OpenCart's
	 */
	public function __construct($registry)
	{
		$this->registry = $registry;
		$this->db = $registry->get('db');
	}

	/**
	 * @param	string	$name		Without the code before it
	 * @param	mixed	$default	When it is not set
	 * @return	mixed
	 */
	public function setting($name, $default = '')
	{
		$value = $this->registry->get('config')->get(self::CODE.'_'.$name);
		return $value === null || $value === '' ? $default : $value;
	}

	/**
	 * @return	Api
	 */
	public function api()
	{
		return new Api($this->setting('key'), $this->setting('from'));
	}

	/**
	 * What the settings say about one message.
	 *
	 * @param	string	$kind	One of MESSAGES
	 * @return	array{on:bool,templates:array<string,array{name:string,language:string,names:array<int,string>|null}>,fields:array<int,string>}
	 */
	public function rule($kind)
	{
		$all = (array) $this->setting('messages', array());
		return (array) ($all[$kind] ?? array()) + array('on' => false, 'templates' => array(), 'fields' => self::MESSAGES[$kind]);
	}

	/** The table of messages. */
	public function install()
	{
		$this->db->query("CREATE TABLE IF NOT EXISTS `".DB_PREFIX."arabybot_whatsapp` (
			`message_id` INT(11) NOT NULL AUTO_INCREMENT,
			`reference` VARCHAR(80) NOT NULL,
			`kind` VARCHAR(12) NOT NULL,
			`order_id` INT(11) NOT NULL,
			`order_history_id` INT(11) NOT NULL,
			`recipient` VARCHAR(20) NOT NULL DEFAULT '',
			`status` VARCHAR(10) NOT NULL DEFAULT 'waiting',
			`attempts` INT(3) NOT NULL DEFAULT 0,
			`reason` VARCHAR(255) NOT NULL DEFAULT '',
			`next_at` DATETIME NOT NULL,
			`date_added` DATETIME NOT NULL,
			`date_modified` DATETIME NOT NULL,
			PRIMARY KEY (`message_id`),
			UNIQUE KEY `reference` (`reference`),
			KEY `status` (`status`, `next_at`)
		) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci");
	}

	public function uninstall()
	{
		$this->db->query("DROP TABLE IF EXISTS `".DB_PREFIX."arabybot_whatsapp`");
	}

	/**
	 * An order got a new line in its history: which messages does that mean?
	 *
	 * @param	int	$order_id	The order
	 * @return	int	How many were put in the queue
	 */
	public function history($order_id)
	{
		$order_id = (int) $order_id;
		if (!$order_id || !$this->setting('status', 0) || $this->setting('key') === '') {
			return 0;
		}
		$rows = $this->db->query("SELECT `order_history_id`, `order_status_id`, `comment`, `notify` FROM `".DB_PREFIX."order_history` WHERE `order_id` = '".$order_id."' AND `order_status_id` > 0 ORDER BY `order_history_id` DESC LIMIT 2")->rows;
		if (!$rows) {
			return 0;
		}
		$id = (int) $rows[0]['order_history_id'];
		$added = 0;
		if (count($rows) === 1) { // The first status of an order: it has just been placed.
			if ($this->rule('order')['on'] && $this->agreed($order_id)) {
				$added += $this->add('order', $order_id, $id);
			}
			if ($this->rule('owner')['on']) {
				foreach ($this->owners() as $n => $number) {
					$added += $this->add('owner', $order_id, $id, $number, $n);
				}
			}
			return $added;
		}
		if ($this->setting('notify', 1) && !$rows[0]['notify']) { // "Notify customer" was not ticked.
			return 0;
		}
		$only = array_map('intval', (array) $this->setting('statuses', array()));
		if ($only && !in_array((int) $rows[0]['order_status_id'], $only, true)) {
			return 0;
		}
		$kind = '';
		if ($this->rule('note')['on'] && self::plain($rows[0]['comment']) !== '') {
			$kind = 'note';
		} elseif ($this->rule('status')['on'] && $rows[0]['order_status_id'] != $rows[1]['order_status_id']) {
			$kind = 'status';
		}
		return $kind !== '' && $this->agreed($order_id) ? $this->add($kind, $order_id, $id) : 0;
	}

	/**
	 * The numbers that hear about new orders.
	 *
	 * @return	array<int,string>
	 */
	public function owners()
	{
		preg_match_all('/\d{8,15}/', (string) $this->setting('owners'), $m);
		return array_slice(array_values(array_unique($m[0])), 0, 5);
	}

	/**
	 * With a consent box chosen in the settings, only customers who ticked it get messages.
	 *
	 * @param	int	$order_id	The order
	 * @return	bool
	 */
	private function agreed($order_id)
	{
		$field = (int) $this->setting('consent', 0);
		if (!$field) {
			return true;
		}
		$order = $this->db->query("SELECT `custom_field`, `payment_custom_field`, `shipping_custom_field` FROM `".DB_PREFIX."order` WHERE `order_id` = '".(int) $order_id."'")->row;
		foreach ($order as $answers) {
			$answers = json_decode((string) $answers, true);
			if (is_array($answers) && !empty($answers[$field])) {
				return true;
			}
		}
		return false;
	}

	/**
	 * Each message has one reference, here and at ArabyBot: it can never go twice.
	 *
	 * @param	string	$kind		One of MESSAGES
	 * @param	int		$order_id	The order
	 * @param	int		$history_id	The line of its history
	 * @param	string	$recipient	Only for the store's own numbers
	 * @param	int		$n			Which of them
	 * @return	int		1 when it is new
	 */
	private function add($kind, $order_id, $history_id, $recipient = '', $n = 0)
	{
		$reference = $kind.'-'.$order_id.'-'.$history_id.($n ? '-'.$n : '');
		$this->db->query("INSERT IGNORE INTO `".DB_PREFIX."arabybot_whatsapp` SET `reference` = '".$this->db->escape($reference)."', `kind` = '".$this->db->escape($kind)."', `order_id` = '".(int) $order_id."', `order_history_id` = '".(int) $history_id."', `recipient` = '".$this->db->escape($recipient)."', `next_at` = NOW(), `date_added` = NOW(), `date_modified` = NOW()");
		return $this->db->countAffected() > 0 ? 1 : 0;
	}

	/** Send after the page has gone to the customer. */
	public function sendLater()
	{
		if (self::$waiting) {
			return;
		}
		self::$waiting = true;
		register_shutdown_function(function () {
			$free = true;
			if (function_exists('fastcgi_finish_request')) {
				fastcgi_finish_request();
			} elseif (function_exists('litespeed_finish_request')) {
				litespeed_finish_request();
			} else {
				$free = false; // The customer still waits for the page.
			}
			try {
				$this->run(10, $free ? 120 : 5);
			} catch (\Throwable $e) {
				$this->registry->get('log')->write('ArabyBot WhatsApp: '.$e->getMessage());
			}
		});
	}

	/**
	 * Send what waits.
	 *
	 * @param	int	$limit		At most this many
	 * @param	int	$seconds	After this long the rest waits for the next time
	 * @return	int	How many left
	 */
	public function run($limit = 50, $seconds = 60)
	{
		$start = microtime(true);
		$table = "`".DB_PREFIX."arabybot_whatsapp`";
		// A request that died in the middle: the same reference is safe to send again.
		$this->db->query("UPDATE ".$table." SET `status` = 'waiting' WHERE `status` = 'sending' AND `date_modified` < DATE_SUB(NOW(), INTERVAL 10 MINUTE)");
		$this->db->query("UPDATE ".$table." SET `status` = 'failed', `reason` = CONCAT('TOO_OLD ', `reason`), `date_modified` = NOW() WHERE `status` = 'waiting' AND `date_added` < DATE_SUB(NOW(), INTERVAL ".self::HOURS." HOUR)");
		$sent = 0;
		foreach ($this->db->query("SELECT * FROM ".$table." WHERE `status` = 'waiting' AND `next_at` <= NOW() ORDER BY `message_id` LIMIT ".(int) $limit)->rows as $message) {
			if (microtime(true) - $start > $seconds) {
				break;
			}
			$this->db->query("UPDATE ".$table." SET `status` = 'sending', `attempts` = `attempts` + 1, `date_modified` = NOW() WHERE `message_id` = '".(int) $message['message_id']."' AND `status` = 'waiting'");
			if ($this->db->countAffected() < 1) {
				continue; // Another request took it.
			}
			list($status, $reason, $wait) = $this->deliver($message);
			if ($status === 'waiting' && $message['attempts'] + 1 >= self::ATTEMPTS) {
				$status = 'failed';
			}
			$this->db->query("UPDATE ".$table." SET `status` = '".$status."', `reason` = '".$this->db->escape(mb_substr($reason, 0, 250))."', `next_at` = DATE_ADD(NOW(), INTERVAL ".(int) $wait." MINUTE), `date_modified` = NOW() WHERE `message_id` = '".(int) $message['message_id']."'");
			if ($status === 'sent') {
				$sent++;
			} elseif ($wait) {
				break; // Nothing would leave now: the rest waits too.
			}
		}
		return $sent;
	}

	/**
	 * @param	array<string,mixed>	$message	A line of the queue
	 * @return	array{0:string,1:string,2:int}	Its new status, why, and the minutes until the next try
	 */
	private function deliver($message)
	{
		$order = $this->order($message['order_id'], $message['order_history_id']);
		if (!$order) {
			return array('skipped', 'NO_ORDER', 0);
		}
		$owner = $message['kind'] === 'owner';
		$to = $owner ? $message['recipient'] : Phone::of($order['telephone'], $order['country']);
		if ($to === '') {
			return array('skipped', 'NO_PHONE', 0);
		}
		$rule = $this->rule($message['kind']);
		$template = $this->template($rule, $owner ? '' : $order['language']);
		if (!$template) {
			return array('failed', 'NO_TEMPLATE', 0);
		}
		try {
			$this->api()->send($to, $template['name'], $template['language'], self::fill($rule['fields'], $template['names'] ?? null, $order), $this->setting('shop', 'opencart').'-'.$message['reference']);
			return array('sent', '', 0);
		} catch (ApiError $e) {
			$minutes = $e->kind === ApiError::ACCOUNT ? 60 : min(60, 5 * ($message['attempts'] + 1));
			$status = array(ApiError::LATER => 'waiting', ApiError::ACCOUNT => 'waiting', ApiError::UNCERTAIN => 'unknown', ApiError::REFUSED => 'failed');
			return array($status[$e->kind], $e->getMessage(), $status[$e->kind] === 'waiting' ? $minutes : 0);
		}
	}

	/**
	 * The template in the language of the order, else in the store's own, else the first there is.
	 *
	 * @param	array<string,mixed>	$rule	The message's settings
	 * @param	string				$code	OpenCart's language code
	 * @return	array{name:string,language:string,names:array<int,string>|null}|null
	 */
	public function template($rule, $code)
	{
		$own = (string) $this->registry->get('config')->get('config_language');
		foreach (array($code, $own) as $want) {
			if ($want !== '' && !empty($rule['templates'][$want]['name'])) {
				return $rule['templates'][$want];
			}
		}
		foreach ($rule['templates'] as $template) {
			if (!empty($template['name'])) {
				return $template;
			}
		}
		return null;
	}

	/**
	 * @param	array<int,string>		$fields	What goes in each place
	 * @param	array<int,string>|null	$names	The places' names, for a template that has names in place of numbers
	 * @param	array<string,string>	$order	From order()
	 * @return	array<int|string,string>
	 */
	public static function fill($fields, $names, $order)
	{
		$values = array();
		foreach (array_values($fields) as $i => $field) {
			$value = (string) ($order[$field] ?? '');
			$values[$names[$i] ?? $i] = $value === '' ? '-' : $value; // Meta refuses an empty value.
		}
		return $values;
	}

	/**
	 * What the messages say about an order. Read from the tables, because the checkout, the admin and the scheduled address
	 * each have models of their own.
	 *
	 * @param	int	$order_id	The order
	 * @param	int	$history_id	The line of its history
	 * @return	array<string,string>
	 */
	public function order($order_id, $history_id)
	{
		$o = $this->db->query("SELECT * FROM `".DB_PREFIX."order` WHERE `order_id` = '".(int) $order_id."'")->row;
		$h = $this->db->query("SELECT * FROM `".DB_PREFIX."order_history` WHERE `order_history_id` = '".(int) $history_id."' AND `order_id` = '".(int) $order_id."'")->row;
		if (!$o || !$h) {
			return array();
		}
		$language = $this->db->query("SELECT `code` FROM `".DB_PREFIX."language` WHERE `language_id` = '".(int) $o['language_id']."'")->row;
		$status = $this->db->query("SELECT `name` FROM `".DB_PREFIX."order_status` WHERE `order_status_id` = '".(int) $h['order_status_id']."' ORDER BY `language_id` = '".(int) $o['language_id']."' DESC, `language_id` = '".(int) $this->registry->get('config')->get('config_language_id')."' DESC LIMIT 1")->row;
		$countries = array((int) $o['payment_country_id'], (int) $o['shipping_country_id'], (int) $this->registry->get('config')->get('config_country_id'));
		$country = '';
		foreach (array_filter($countries) as $id) {
			$row = $this->db->query("SELECT `iso_code_2` FROM `".DB_PREFIX."country` WHERE `country_id` = '".$id."'")->row;
			if (!empty($row['iso_code_2'])) {
				$country = $row['iso_code_2'];
				break;
			}
		}
		$products = array();
		foreach ($this->db->query("SELECT `name`, `quantity` FROM `".DB_PREFIX."order_product` WHERE `order_id` = '".(int) $order_id."' ORDER BY `order_product_id`")->rows as $p) {
			$products[] = self::plain($p['name'], 60).($p['quantity'] > 1 ? ' × '.(int) $p['quantity'] : '');
		}
		$more = count($products) - 5;
		return array(
			'customer'  => self::plain($o['firstname'].' '.$o['lastname'], 80),
			'number'    => (string) (int) $order_id,
			'store'     => self::plain($o['store_name'], 80),
			'total'     => self::plain($this->registry->get('currency')->format($o['total'], $o['currency_code'], $o['currency_value'])),
			'payment'   => self::method($o['payment_method']),
			'shipping'  => self::method($o['shipping_method']),
			'products'  => self::plain(implode(', ', array_slice($products, 0, 5)).($more > 0 ? ' +'.$more : ''), 300),
			'status'    => self::plain($status['name'] ?? ''),
			'note'      => self::plain($h['comment'], 500),
			'city'      => self::plain($o['shipping_city'] ?: $o['payment_city'], 80),
			'phone'     => self::plain($o['telephone'], 30),
			'telephone' => (string) $o['telephone'],
			'country'   => $country,
			'language'  => (string) ($language['code'] ?? ''),
		);
	}

	/**
	 * OpenCart 3 keeps the name of a payment or shipping method, OpenCart 4 a little JSON with the name in it.
	 *
	 * @param	string|null	$method	From the order
	 * @return	string
	 */
	private static function method($method)
	{
		$json = json_decode((string) $method, true);
		return self::plain(is_array($json) ? ($json['name'] ?? '') : $method, 120);
	}

	/**
	 * One line of plain text: WhatsApp refuses line breaks inside a value.
	 *
	 * @param	string|null	$text	Perhaps with HTML
	 * @param	int			$long	Letters
	 * @return	string
	 */
	public static function plain($text, $long = 200)
	{
		$text = html_entity_decode((string) $text, ENT_QUOTES, 'UTF-8');
		$text = html_entity_decode(strip_tags((string) preg_replace('/<(br|\/p|\/li|\/div)\b[^>]*>/i', ' ', $text)), ENT_QUOTES, 'UTF-8');
		$text = trim((string) preg_replace('/[\s\x{00A0}]+/u', ' ', $text));
		return mb_strlen($text) > $long ? mb_substr($text, 0, $long - 1).'…' : $text;
	}

	/**
	 * Everything the settings page needs, without the key.
	 *
	 * @param	string	$language	The admin's language
	 * @param	array{save:string,connect:string,test:string,run:string,log:string,order:string,cron:string}	$links	Where the page asks
	 * @return	array<string,mixed>
	 */
	public function page($language, $links)
	{
		$config = $this->registry->get('config');
		$languages = $statuses = $boxes = array();
		foreach ($this->db->query("SELECT `code`, `name` FROM `".DB_PREFIX."language` WHERE `status` = '1' ORDER BY `sort_order`, `name`")->rows as $row) {
			$languages[] = array('code' => $row['code'], 'name' => self::plain($row['name']));
		}
		foreach ($this->db->query("SELECT `order_status_id`, `name` FROM `".DB_PREFIX."order_status` WHERE `language_id` = '".(int) $config->get('config_language_id')."' ORDER BY `name`")->rows as $row) {
			$statuses[] = array('id' => (int) $row['order_status_id'], 'name' => self::plain($row['name']));
		}
		foreach ($this->db->query("SELECT cf.`custom_field_id`, cfd.`name` FROM `".DB_PREFIX."custom_field` cf LEFT JOIN `".DB_PREFIX."custom_field_description` cfd ON (cf.`custom_field_id` = cfd.`custom_field_id` AND cfd.`language_id` = '".(int) $config->get('config_language_id')."') WHERE cf.`type` = 'checkbox' AND cf.`status` = '1'")->rows as $row) {
			$boxes[] = array('id' => (int) $row['custom_field_id'], 'name' => self::plain($row['name']));
		}
		$messages = array();
		foreach (array_keys(self::MESSAGES) as $kind) {
			$rule = $this->rule($kind);
			foreach ($rule['templates'] as $code => $t) {
				$rule['templates'][$code] = $t['name'].'|'.$t['language'];
			}
			$rule['templates'] = (object) $rule['templates'];
			$messages[$kind] = $rule;
		}
		$key = (string) $this->setting('key');
		return array(
			'text' => self::text($language), 'links' => $links, 'fields' => self::FIELDS, 'defaults' => self::MESSAGES,
			'ready' => array('ar' => self::text('ar')['ready'], 'en' => self::text('en')['ready'], 'fr' => self::text('fr')['ready']),
			'samples' => array('ar' => self::text('ar')['samples'], 'en' => self::text('en')['samples'], 'fr' => self::text('fr')['samples']),
			'languages' => $languages, 'statuses' => $statuses, 'boxes' => $boxes,
			'phoneHidden' => $config->get('config_telephone_display') !== null && !$config->get('config_telephone_display'),
			'status' => (int) $this->setting('status', 0), 'key' => $key === '' ? '' : substr($key, -4), 'from' => (string) $this->setting('from'), 'owners' => (string) $this->setting('owners'),
			'notify' => (int) $this->setting('notify', 1), 'consent' => (int) $this->setting('consent', 0), 'only' => array_map('intval', (array) $this->setting('statuses', array())), 'messages' => $messages,
		);
	}

	/**
	 * The page's words. An admin in "ar-eg" reads the Arabic ones.
	 *
	 * @param	string	$language	OpenCart's language code
	 * @return	array<string,mixed>
	 */
	public static function text($language)
	{
		$two = strtolower(substr((string) $language, 0, 2));
		return require __DIR__.'/text_'.(in_array($two, array('ar', 'fr'), true) ? $two : 'en').'.php';
	}

	/**
	 * Ask ArabyBot for the account's numbers and templates.
	 *
	 * @param	array<string,mixed>	$data	From the page: a key that is not saved yet, perhaps
	 * @return	array<string,mixed>
	 */
	public function connect($data)
	{
		$key = trim((string) ($data['key'] ?? ''));
		$api = new Api($key !== '' ? $key : $this->setting('key'), $data['from'] ?? $this->setting('from'));
		try {
			$numbers = array();
			foreach ((array) ($api->me()['numbers'] ?? array()) as $n) {
				$numbers[] = array('number' => (string) ($n['number'] ?? ''), 'name' => (string) ($n['name'] ?? ''));
			}
			return array('numbers' => $numbers, 'templates' => (object) $api->templates());
		} catch (ApiError $e) {
			return array('error' => $e->getMessage(), 'reason' => $e->reason);
		}
	}

	/**
	 * Check what the page sends and make the settings of it.
	 *
	 * @param	array<string,mixed>	$data	From the page
	 * @return	array{0:array<string,mixed>,1:array<string,string>}	The settings, and the errors: field => name of the text
	 */
	public function check($data)
	{
		$errors = array();
		$key = trim((string) ($data['key'] ?? ''));
		if ($key !== '' && !preg_match('/^abk_\S{8,200}$/', $key)) {
			$errors['key'] = 'badKey';
		}
		$key = $key !== '' ? $key : (string) $this->setting('key');
		$from = (string) preg_replace('/\D+/', '', (string) ($data['from'] ?? ''));
		$known = null;
		if ($key !== '' && !$errors) {
			try {
				$known = (new Api($key, $from))->templates();
			} catch (ApiError $e) {
				$known = null; // ArabyBot does not answer now: what was chosen before is kept.
			}
		}
		$messages = array();
		foreach (self::MESSAGES as $kind => $fields) {
			$given = (array) ($data['messages'][$kind] ?? array());
			$before = $this->rule($kind)['templates'];
			$templates = $counts = array();
			foreach ((array) ($given['templates'] ?? array()) as $code => $chosen) {
				if (!preg_match('/^[A-Za-z_-]{2,12}$/', (string) $code) || !is_string($chosen) || strpos($chosen, '|') === false) {
					continue;
				}
				if ($known !== null && isset($known[$chosen])) {
					$templates[$code] = array('name' => $known[$chosen]['name'], 'language' => $known[$chosen]['language'], 'names' => $known[$chosen]['names']);
					$counts[$known[$chosen]['count']] = true;
				} elseif (isset($before[$code]) && $before[$code]['name'].'|'.$before[$code]['language'] === $chosen) {
					$templates[$code] = $before[$code];
				}
			}
			$on = !empty($given['on']);
			if ($on && !$templates) {
				$errors[$kind] = 'needsTemplate';
			} elseif (count($counts) > 1) {
				$errors[$kind] = 'needsSame';
			}
			$chosen = array_values(array_intersect((array) ($given['fields'] ?? array()), self::FIELDS));
			$messages[$kind] = array('on' => $on, 'templates' => $templates, 'fields' => array_slice($counts ? array_pad($chosen, (int) key($counts), 'number') : ($chosen ?: $fields), 0, $counts ? (int) key($counts) : 20));
		}
		preg_match_all('/\d{8,15}/', (string) preg_replace('/(?<=\d)[ ().-]+(?=\d)/', '', (string) ($data['owners'] ?? '')), $owners);
		if ($messages['owner']['on'] && !$owners[0]) {
			$errors['owners'] = 'needsOwner';
		}
		return array(array(
			self::CODE.'_status' => empty($data['status']) ? 0 : 1, self::CODE.'_key' => $key, self::CODE.'_from' => $from, self::CODE.'_owners' => implode(', ', array_slice(array_unique($owners[0]), 0, 5)),
			self::CODE.'_notify' => empty($data['notify']) ? 0 : 1, self::CODE.'_consent' => (int) ($data['consent'] ?? 0), self::CODE.'_statuses' => array_values(array_filter(array_map('intval', (array) ($data['only'] ?? array())))),
			self::CODE.'_messages' => $messages, self::CODE.'_shop' => $this->setting('shop') ?: bin2hex(random_bytes(4)), self::CODE.'_cron' => $this->setting('cron') ?: bin2hex(random_bytes(16)),
		), $errors);
	}

	/**
	 * One real message with sample values.
	 *
	 * @param	string	$kind		One of MESSAGES
	 * @param	string	$to			With the country code
	 * @param	string	$code		OpenCart's language code
	 * @return	array<string,mixed>
	 */
	public function test($kind, $to, $code)
	{
		$to = (string) preg_replace('/\D+/', '', (string) $to);
		$rule = isset(self::MESSAGES[$kind]) ? $this->rule($kind) : array('templates' => array());
		if (empty($rule['templates'][$code]['name']) || strlen($to) < 8 || strlen($to) > 15) {
			return array('error' => '', 'reason' => 'testMissing');
		}
		$template = $rule['templates'][$code];
		$samples = self::text($template['language'])['samples'];
		$samples['store'] = self::plain($this->registry->get('config')->get('config_name'), 80);
		try {
			$this->api()->send($to, $template['name'], $template['language'], self::fill($rule['fields'], $template['names'] ?? null, $samples), 'test-'.bin2hex(random_bytes(8)));
			return array('sent' => true);
		} catch (ApiError $e) {
			return array('error' => $e->getMessage(), 'reason' => $e->reason);
		}
	}

	/**
	 * The last messages, newest first. No number and no text is kept.
	 *
	 * @return	array<int,array<string,mixed>>
	 */
	public function log()
	{
		$rows = array();
		foreach ($this->db->query("SELECT * FROM `".DB_PREFIX."arabybot_whatsapp` ORDER BY `message_id` DESC LIMIT 50")->rows as $row) {
			$rows[] = array('order' => (int) $row['order_id'], 'kind' => $row['kind'], 'status' => $row['status'], 'reason' => $row['reason'], 'at' => substr($row['date_modified'], 0, 16));
		}
		return $rows;
	}
}
