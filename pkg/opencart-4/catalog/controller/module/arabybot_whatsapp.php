<?php
/**
 * ArabyBot WhatsApp for OpenCart 4. Copyright (C) 2026 ArabyBot <support@arabybot.com>. GPL-3.0-or-later.
 */
namespace Opencart\Catalog\Controller\Extension\ArabybotWhatsapp\Module;

require_once DIR_EXTENSION.'arabybot_whatsapp/system/library/arabybot_whatsapp/arabybot_whatsapp.php';

/**
 * Listens to the orders.
 */
class ArabybotWhatsapp extends \Opencart\System\Engine\Controller
{
	/**
	 * After an order got a new line in its history: from the checkout, a payment company or the admin.
	 *
	 * @param	string				$route	The model's method
	 * @param	array<int,mixed>	$args	order_id, order_status_id, comment, notify, override
	 * @param	mixed				$output	Not used
	 */
	public function order(&$route = '', &$args = array(), &$output = null)
	{
		if (empty($args[0])) {
			return;
		}
		try {
			$shop = new \ArabyBot\OpenCart\Shop($this->registry);
			if ($shop->history($args[0])) {
				$shop->sendLater();
			}
		} catch (\Throwable $e) { // Whatever happens here, the order goes on.
			$this->log->write('ArabyBot WhatsApp: '.$e->getMessage());
		}
	}

	/** For a scheduled task: sends what waits. */
	public function cron()
	{
		$shop = new \ArabyBot\OpenCart\Shop($this->registry);
		$secret = (string) $shop->setting('cron');
		$given = $this->request->get['token'] ?? '';
		if ($secret === '' || !is_string($given) || !hash_equals($secret, $given)) {
			$this->response->addHeader(($this->request->server['SERVER_PROTOCOL'] ?? 'HTTP/1.1').' 403 Forbidden');
			$this->response->setOutput('no'); // OpenCart sends no header with an empty page.
			return;
		}
		$this->response->addHeader('Content-Type: text/plain; charset=utf-8');
		$this->response->setOutput('sent '.$shop->run());
	}
}
