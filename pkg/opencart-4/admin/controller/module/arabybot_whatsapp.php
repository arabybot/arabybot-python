<?php
/**
 * ArabyBot WhatsApp for OpenCart 4. Copyright (C) 2026 ArabyBot <support@arabybot.com>. GPL-3.0-or-later.
 */
namespace Opencart\Admin\Controller\Extension\ArabybotWhatsapp\Module;

require_once DIR_EXTENSION.'arabybot_whatsapp/system/library/arabybot_whatsapp/arabybot_whatsapp.php';

/**
 * The settings page.
 */
class ArabybotWhatsapp extends \Opencart\System\Engine\Controller
{
	const ROUTE = 'extension/arabybot_whatsapp/module/arabybot_whatsapp';

	/** The page. */
	public function index(): void
	{
		$this->load->language(self::ROUTE);
		$this->document->setTitle($this->language->get('heading_title'));
		$token = 'user_token='.$this->session->data['user_token'];
		$shop = new \ArabyBot\OpenCart\Shop($this->registry);
		$shop->install(); // An update may bring a table that an older version did not have.

		$links = array('order' => $this->link('sale/order.info', '&order_id='), 'cron' => $this->cron($shop->setting('cron')));
		foreach (array('save', 'connect', 'test', 'run', 'log') as $action) {
			$links[$action] = $this->link(self::ROUTE.'.'.$action);
		}
		$data = array(
			'heading_title' => $this->language->get('heading_title'),
			'button_back' => $this->language->get('button_back'),
			'back' => $this->url->link('marketplace/extension', $token.'&type=module'),
			'breadcrumbs' => array(
				array('text' => $this->language->get('text_home'), 'href' => $this->url->link('common/dashboard', $token)),
				array('text' => $this->language->get('text_extension'), 'href' => $this->url->link('marketplace/extension', $token.'&type=module')),
				array('text' => $this->language->get('heading_title'), 'href' => $this->url->link(self::ROUTE, $token)),
			),
			'page_data' => json_encode($shop->page($this->config->get('config_language_admin'), $links) + array('log' => $shop->log()), JSON_HEX_TAG | JSON_HEX_AMP | JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE),
			'header' => $this->load->controller('common/header'),
			'column_left' => $this->load->controller('common/column_left'),
			'footer' => $this->load->controller('common/footer'),
		);
		$this->response->setOutput($this->load->view(self::ROUTE, $data));
	}

	/** Save the settings. */
	public function save(): void
	{
		$shop = $this->shop();
		if (!$shop) {
			return;
		}
		list($settings, $errors) = $shop->check($this->sent());
		if ($errors) {
			$this->json(array('errors' => $errors));
			return;
		}
		$this->load->model('setting/setting');
		$this->model_setting_setting->editSetting(\ArabyBot\OpenCart\Shop::CODE, $settings);
		$this->json(array('saved' => true, 'key' => substr($settings[\ArabyBot\OpenCart\Shop::CODE.'_key'], -4), 'cron' => $this->cron($settings[\ArabyBot\OpenCart\Shop::CODE.'_cron'])));
	}

	/** The numbers and templates of the account. */
	public function connect(): void
	{
		$shop = $this->shop();
		if ($shop) {
			$this->json($shop->connect($this->sent()));
		}
	}

	/** One message with sample values. */
	public function test(): void
	{
		$shop = $this->shop();
		if ($shop) {
			$sent = $this->sent();
			$this->json($shop->test((string) ($sent['kind'] ?? ''), (string) ($sent['to'] ?? ''), (string) ($sent['code'] ?? '')));
		}
	}

	/** Send what waits. */
	public function run(): void
	{
		$shop = $this->shop();
		if ($shop) {
			$shop->run();
			$this->json(array('log' => $shop->log()));
		}
	}

	/** The last messages. */
	public function log(): void
	{
		$shop = $this->shop();
		if ($shop) {
			$this->json(array('log' => $shop->log()));
		}
	}

	/** Called by OpenCart when the extension is installed. */
	public function install(): void
	{
		(new \ArabyBot\OpenCart\Shop($this->registry))->install();
		$this->load->model('setting/event');
		$this->model_setting_event->deleteEventByCode('arabybot_whatsapp');
		// The question mark stands for one letter: OpenCart 4.0 writes order/addHistory and 4.1 order.addHistory.
		$this->model_setting_event->addEvent(array('code' => 'arabybot_whatsapp', 'description' => 'ArabyBot WhatsApp: order messages', 'trigger' => 'catalog/model/checkout/order?addHistory/after', 'action' => self::ROUTE.'.order', 'status' => 1, 'sort_order' => 0));
	}

	/** Called by OpenCart when the extension is uninstalled. */
	public function uninstall(): void
	{
		$this->load->model('setting/event');
		$this->model_setting_event->deleteEventByCode('arabybot_whatsapp');
		(new \ArabyBot\OpenCart\Shop($this->registry))->uninstall();
	}

	/**
	 * For the page's own requests: only from an admin who may change this extension.
	 *
	 * @return	\ArabyBot\OpenCart\Shop|null
	 */
	private function shop()
	{
		if ($this->request->server['REQUEST_METHOD'] !== 'POST' || !$this->user->hasPermission('modify', self::ROUTE)) {
			$this->json(array('errors' => array('all' => 'noRight'), 'error' => \ArabyBot\OpenCart\Shop::text($this->config->get('config_language_admin'))['noRight'], 'reason' => 'noRight'));
			return null;
		}
		return new \ArabyBot\OpenCart\Shop($this->registry);
	}

	/**
	 * @return	array<string,mixed>	What the page sent
	 */
	private function sent()
	{
		return (array) json_decode((string) file_get_contents('php://input'), true);
	}

	/**
	 * @param	array<string,mixed>	$answer	For the page
	 */
	private function json($answer)
	{
		$this->response->addHeader('Content-Type: application/json');
		$this->response->setOutput((string) json_encode($answer, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE));
	}

	/**
	 * @param	string	$route	In the admin
	 * @param	string	$more	After the token
	 * @return	string	Without &amp;, for a script
	 */
	private function link($route, $more = '')
	{
		return str_replace('&amp;', '&', $this->url->link($route, 'user_token='.$this->session->data['user_token'].$more));
	}

	/**
	 * @param	string	$secret	From the settings
	 * @return	string	The address for a scheduled task
	 */
	private function cron($secret)
	{
		return $secret === '' ? '…' : (defined('HTTPS_CATALOG') ? HTTPS_CATALOG : HTTP_CATALOG).'index.php?route='.self::ROUTE.'.cron&token='.$secret;
	}
}
