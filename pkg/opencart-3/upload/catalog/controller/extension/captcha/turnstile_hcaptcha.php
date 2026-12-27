<?php
/**
 * Turnstile or hCaptcha on the store's forms. MIT, ArabyHost.
 */
class ControllerExtensionCaptchaTurnstileHcaptcha extends Controller {
	const SERVICES = [
		'turnstile' => ['https://challenges.cloudflare.com/turnstile/v0/siteverify', 'cf-turnstile-response'],
		'hcaptcha'  => ['https://api.hcaptcha.com/siteverify', 'h-captcha-response']
	];

	/**
	 * The widget, printed inside the form.
	 *
	 * @return string
	 */
	public function index($error = []) {
		$this->load->language('extension/captcha/turnstile_hcaptcha');

		$data['service'] = $this->service();
		$data['site_key'] = $this->config->get('captcha_turnstile_hcaptcha_key');
		$data['theme'] = $this->config->get('captcha_turnstile_hcaptcha_theme') == 'dark' ? 'dark' : 'light';
		$data['language'] = substr((string)($this->session->data['language'] ?? $this->config->get('config_language')), 0, 2);
		$data['error_captcha'] = $error['captcha'] ?? '';
		$data['checkout'] = strpos((string)($this->request->get['route'] ?? ''), 'checkout/') === 0;
		$data['id'] = 'captcha-' . bin2hex(random_bytes(4));

		return $this->load->view('extension/captcha/turnstile_hcaptcha', $data);
	}

	/**
	 * Called by the store when the form arrives.
	 *
	 * @return string the message to show, empty when the visitor passed
	 */
	public function validate() {
		$this->load->language('extension/captcha/turnstile_hcaptcha');

		$service = $this->service();
		$token = $this->request->post[self::SERVICES[$service][1]] ?? '';

		if (!is_string($token) || $token === '' || strlen($token) > 8192) {
			return $this->language->get('error_captcha');
		}

		// A form sent back because another field was wrong still holds the same token, and the service accepts a token
		// only once. So a token that passed is good for four more tries by the same visitor within five minutes.
		$passed = $this->session->data['captcha_passed'] ?? [];

		if (($passed['token'] ?? '') === sha1($token) && $passed['until'] > time() && $passed['left'] > 0) {
			$this->session->data['captcha_passed']['left']--;

			return '';
		}

		$answer = $this->ask(self::SERVICES[$service][0], ['secret' => $this->config->get('captcha_turnstile_hcaptcha_secret'), 'response' => $token]);

		if ($answer === null) {
			$this->log->write('Turnstile and hCaptcha: ' . $service . ' did not answer, a form was held back');

			return $this->language->get('error_service');
		}

		if (($answer['success'] ?? false) !== true) {
			if (array_intersect((array)($answer['error-codes'] ?? []), ['invalid-input-secret', 'missing-input-secret', 'sitekey-secret-mismatch'])) {
				$this->log->write('Turnstile and hCaptcha: ' . $service . ' does not accept the secret key');
			}

			return $this->language->get('error_captcha');
		}

		$this->session->data['captcha_passed'] = ['token' => sha1($token), 'until' => time() + 300, 'left' => 4];

		return '';
	}

	private function service(): string {
		return $this->config->get('captcha_turnstile_hcaptcha_service') == 'hcaptcha' ? 'hcaptcha' : 'turnstile';
	}

	private function ask(string $url, array $fields): ?array {
		$curl = curl_init($url);

		curl_setopt_array($curl, [CURLOPT_POST => true, CURLOPT_POSTFIELDS => http_build_query($fields), CURLOPT_RETURNTRANSFER => true, CURLOPT_CONNECTTIMEOUT => 5, CURLOPT_TIMEOUT => 10]);

		$answer = json_decode((string)curl_exec($curl), true);

		return is_array($answer) ? $answer : null;
	}
}
