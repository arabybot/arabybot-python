<?php
class ControllerExtensionCaptchaTurnstileHcaptcha extends Controller {
	private $error = array();

	public function index() {
		$this->load->language('extension/captcha/turnstile_hcaptcha');

		$this->document->setTitle($this->language->get('heading_title'));

		$this->load->model('setting/setting');

		if (($this->request->server['REQUEST_METHOD'] == 'POST') && $this->validate()) {
			$this->model_setting_setting->editSetting('captcha_turnstile_hcaptcha', $this->request->post);

			$this->session->data['success'] = $this->language->get('text_success');

			$this->response->redirect($this->url->link('marketplace/extension', 'user_token=' . $this->session->data['user_token'] . '&type=captcha', true));
		}

		if (isset($this->error['warning'])) {
			$data['error_warning'] = $this->error['warning'];
		} else {
			$data['error_warning'] = '';
		}

		if (isset($this->error['key'])) {
			$data['error_key'] = $this->error['key'];
		} else {
			$data['error_key'] = '';
		}

		if (isset($this->error['server'])) {
			$data['error_server'] = $this->error['server'];
		} else {
			$data['error_server'] = '';
		}

		if (isset($this->error['secret'])) {
			$data['error_secret'] = $this->error['secret'];
		} else {
			$data['error_secret'] = '';
		}

		$data['breadcrumbs'] = array();

		$data['breadcrumbs'][] = array(
			'text' => $this->language->get('text_home'),
			'href' => $this->url->link('common/dashboard', 'user_token=' . $this->session->data['user_token'], true)
		);

		$data['breadcrumbs'][] = array(
			'text' => $this->language->get('text_extension'),
			'href' => $this->url->link('marketplace/extension', 'user_token=' . $this->session->data['user_token'] . '&type=captcha', true)
		);

		$data['breadcrumbs'][] = array(
			'text' => $this->language->get('heading_title'),
			'href' => $this->url->link('extension/captcha/turnstile_hcaptcha', 'user_token=' . $this->session->data['user_token'], true)
		);

		$data['action'] = $this->url->link('extension/captcha/turnstile_hcaptcha', 'user_token=' . $this->session->data['user_token'], true);

		$data['cancel'] = $this->url->link('marketplace/extension', 'user_token=' . $this->session->data['user_token'] . '&type=captcha', true);

		foreach (['service', 'server', 'key', 'secret', 'theme', 'status'] as $field) {
			$data[$field] = $this->request->post['captcha_turnstile_hcaptcha_' . $field] ?? $this->config->get('captcha_turnstile_hcaptcha_' . $field);
		}

		$data['header'] = $this->load->controller('common/header');
		$data['column_left'] = $this->load->controller('common/column_left');
		$data['footer'] = $this->load->controller('common/footer');

		$this->response->setOutput($this->load->view('extension/captcha/turnstile_hcaptcha', $data));
	}

	protected function validate() {
		if (!$this->user->hasPermission('modify', 'extension/captcha/turnstile_hcaptcha')) {
			$this->error['warning'] = $this->language->get('error_permission');
		}

		$own = ($this->request->post['captcha_turnstile_hcaptcha_service'] ?? '') == 'cap';

		foreach (['key', 'secret'] as $field) {
			$value = trim((string)($this->request->post['captcha_turnstile_hcaptcha_' . $field] ?? ''));

			if (!preg_match($own && $field == 'key' ? '/^[\w-]{6,100}$/' : '/^[\w-]{20,100}$/', $value)) {
				$this->error[$field] = $this->language->get('error_' . $field);
			}

			$this->request->post['captcha_turnstile_hcaptcha_' . $field] = $value;
		}

		$server = trim((string)($this->request->post['captcha_turnstile_hcaptcha_server'] ?? ''));

		if ($own && !preg_match('#^https?://[\w.:-]+(/[\w./-]*)?$#', $server)) {
			$this->error['server'] = $this->language->get('error_server');
		}

		$this->request->post['captcha_turnstile_hcaptcha_server'] = $server;

		return !$this->error;
	}
}
