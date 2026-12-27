<?php
namespace Opencart\Admin\Controller\Extension\TurnstileHcaptcha\Captcha;
/**
 * Class TurnstileHcaptcha
 *
 * @package Opencart\Admin\Controller\Extension\TurnstileHcaptcha\Captcha
 */
class TurnstileHcaptcha extends \Opencart\System\Engine\Controller {
	/**
	 * Index
	 *
	 * @return void
	 */
	public function index(): void {
		$this->load->language('extension/turnstile_hcaptcha/captcha/turnstile_hcaptcha');

		$this->document->setTitle($this->language->get('heading_title'));

		$data['breadcrumbs'] = [];

		$data['breadcrumbs'][] = [
			'text' => $this->language->get('text_home'),
			'href' => $this->url->link('common/dashboard', 'user_token=' . $this->session->data['user_token'])
		];

		$data['breadcrumbs'][] = [
			'text' => $this->language->get('text_extension'),
			'href' => $this->url->link('marketplace/extension', 'user_token=' . $this->session->data['user_token'] . '&type=captcha')
		];

		$data['breadcrumbs'][] = [
			'text' => $this->language->get('heading_title'),
			'href' => $this->url->link('extension/turnstile_hcaptcha/captcha/turnstile_hcaptcha', 'user_token=' . $this->session->data['user_token'])
		];

		$data['save'] = $this->url->link('extension/turnstile_hcaptcha/captcha/turnstile_hcaptcha.save', 'user_token=' . $this->session->data['user_token']);
		$data['back'] = $this->url->link('marketplace/extension', 'user_token=' . $this->session->data['user_token'] . '&type=captcha');

		foreach (['service', 'server', 'key', 'secret', 'theme', 'status'] as $field) {
			$data[$field] = $this->config->get('captcha_turnstile_hcaptcha_' . $field);
		}

		$data['header'] = $this->load->controller('common/header');
		$data['column_left'] = $this->load->controller('common/column_left');
		$data['footer'] = $this->load->controller('common/footer');

		$this->response->setOutput($this->load->view('extension/turnstile_hcaptcha/captcha/turnstile_hcaptcha', $data));
	}

	/**
	 * Save
	 *
	 * @return void
	 */
	public function save(): void {
		$this->load->language('extension/turnstile_hcaptcha/captcha/turnstile_hcaptcha');

		$json = [];

		if (!$this->user->hasPermission('modify', 'extension/turnstile_hcaptcha/captcha/turnstile_hcaptcha')) {
			$json['error']['warning'] = $this->language->get('error_permission');
		}

		$own = ($this->request->post['captcha_turnstile_hcaptcha_service'] ?? '') == 'cap';

		foreach (['key', 'secret'] as $field) {
			$value = trim((string)($this->request->post['captcha_turnstile_hcaptcha_' . $field] ?? ''));

			if (!preg_match($own && $field == 'key' ? '/^[\w-]{6,100}$/' : '/^[\w-]{20,100}$/', $value)) {
				$json['error'][$field] = $this->language->get('error_' . $field);
			}

			$this->request->post['captcha_turnstile_hcaptcha_' . $field] = $value;
		}

		$server = trim((string)($this->request->post['captcha_turnstile_hcaptcha_server'] ?? ''));

		if ($own && !preg_match('#^https?://[\w.:-]+(/[\w./-]*)?$#', $server)) {
			$json['error']['server'] = $this->language->get('error_server');
		}

		$this->request->post['captcha_turnstile_hcaptcha_server'] = $server;

		if (!$json) {
			// Setting
			$this->load->model('setting/setting');

			$this->model_setting_setting->editSetting('captcha_turnstile_hcaptcha', $this->request->post);

			$json['success'] = $this->language->get('text_success');
		}

		$this->response->addHeader('Content-Type: application/json');
		$this->response->setOutput(json_encode($json));
	}
}
