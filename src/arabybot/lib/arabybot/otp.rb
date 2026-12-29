# frozen_string_literal: true

module Arabybot
  # Sign-in codes over WhatsApp. ArabyBot makes the code, sends it and checks it.
  #
  #   otp = Arabybot::Otp.new(public_key: ENV.fetch('ARABYBOT_OTP_PUBLIC_KEY'), secret: ENV.fetch('ARABYBOT_OTP_SECRET'))
  #   id = otp.deliver(phone: '966501234567', lang: 'en')['request_id']
  #   otp.verify(id, params[:code])
  class Otp
    # With the secret every request is signed, which matches the app's "Sign requests" setting.
    def initialize(public_key: ENV['ARABYBOT_OTP_PUBLIC_KEY'], secret: ENV['ARABYBOT_OTP_SECRET'], **options)
      raise Error.new('no public key: it starts with ab_otp_', code: 'NO_KEY') if public_key.to_s.strip.empty?

      @public_key = public_key.strip
      @secret = secret.to_s.strip
      @http = Http.new(**options)
    end

    # Sends a code. The answer has "request_id", "expires_in" and "expires_at".
    def deliver(phone:, lang: nil, length: nil, expiry_seconds: nil, metadata: nil)
      post('send', { phone: phone, lang: lang, length: length, expiry_seconds: expiry_seconds, metadata: metadata }.compact)
    end

    # Raises an Error with the code "invalid_code" and attempts_remaining when the code is wrong.
    def verify(request_id, code)
      post('verify', { request_id: request_id, code: code.to_s })
    end

    # True or false for the usual case. Every other failure, such as an expired code, is still raised.
    def valid?(request_id, code)
      verify(request_id, code)
      true
    rescue Error => e
      raise unless e.code == 'invalid_code'

      false
    end

    # Sends the code of the same request again.
    def resend(request_id)
      post('resend', { request_id: request_id })
    end

    private

    def post(path, fields)
      body = JSON.generate(fields)
      headers = { 'X-Public-Key' => @public_key }
      headers['X-Signature'] = "sha256=#{OpenSSL::HMAC.hexdigest('SHA256', @secret, body)}" unless @secret.empty?
      @http.call(:post, "/wa_otp_api/#{path}", headers, body)
    end
  end
end
