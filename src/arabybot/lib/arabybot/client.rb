# frozen_string_literal: true

module Arabybot
  # Sends WhatsApp messages from your own number. The key starts with abk_ and is made under
  # "Developer tools" in ArabyBot.
  #
  #   client = Arabybot::Client.new(ENV.fetch('ARABYBOT_KEY'))
  #   client.send_template(to: '966501234567', template: 'order_shipped', language: 'en',
  #                        variables: ['Sara', '1042'], reference: 'order-1042-shipped')
  class Client
    # host, timeout (seconds), retries and agent (added to the User-Agent) are optional.
    def initialize(key = ENV['ARABYBOT_KEY'], **options)
      raise Error.new('no send key: it starts with abk_', code: 'NO_KEY') if key.to_s.strip.empty?

      @headers = { 'Authorization' => "Bearer #{key.strip}" }
      @http = Http.new(**options)
    end

    # Sends an approved template, at any hour. A reference makes a second try harmless: ArabyBot
    # answers with the first message and "duplicate" => true, and sends nothing.
    def send_template(to:, template:, language: nil, variables: nil, header: nil, buttons: nil, from: nil, reference: nil)
      send_message('template', to: to, template: template, language: language, variables: variables, header: header,
                               buttons: buttons, from: from, reference: reference)
    end

    # Sends a text, which WhatsApp delivers only within 24 hours of the person's last message to you.
    def send_text(to:, text:, from: nil, reference: nil)
      send_message('text', to: to, text: text, from: from, reference: reference)
    end

    # Where a message is now: queued, accepted, sent, delivered, read or failed.
    def message(id)
      read("messages/#{URI.encode_www_form_component(id.to_s)}")
    end

    # Your templates, each with its state and an example request.
    def templates(from: nil)
      read("templates#{"?from=#{URI.encode_www_form_component(from)}" if from}")['templates'] || []
    end

    # The key's name and the numbers it sends from.
    def me
      read('me')
    end

    private

    def read(path)
      @http.call(:get, "/api/v1/#{path}", @headers, repeat: true)
    end

    def send_message(kind, fields)
      body = fields.compact
      @http.call(:post, "/api/v1/messages/#{kind}", @headers, JSON.generate(body), repeat: body.key?(:reference))
    end
  end
end
