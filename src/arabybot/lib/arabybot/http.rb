# frozen_string_literal: true

require 'json'
require 'net/http'
require 'openssl'
require 'uri'

module Arabybot
  # One door for every request. Internal.
  class Http
    HOST = 'https://app.arabybot.com'
    LOCAL = %w[localhost 127.0.0.1 ::1].freeze
    LONGEST_WAIT = 60

    def initialize(host: HOST, timeout: 30, retries: 2, agent: nil)
      @host = URI.parse(host.to_s.chomp('/'))
      local = @host.is_a?(URI::HTTP) && LOCAL.include?(@host.hostname)
      raise ArgumentError, 'the host has to be an https address' unless @host.is_a?(URI::HTTPS) || local

      @timeout = timeout
      @retries = retries
      @agent = ["arabybot-ruby/#{VERSION}", "Ruby/#{RUBY_VERSION}", agent].compact.join(' ')
    end

    # repeat: a second try cannot do harm, because the request only reads or carries a reference.
    def call(verb, path, headers, body = nil, repeat: false)
      tries = 0
      begin
        answer(exchange(verb, path, headers, body))
      rescue Error => e
        wait = e.retry_after || (0.5 * (2**tries))
        raise if !repeat || !e.temporary? || tries >= @retries || wait > LONGEST_WAIT

        tries += 1
        pause(wait)
        retry
      end
    end

    private

    def pause(seconds)
      sleep(seconds)
    end

    def exchange(verb, path, headers, body)
      address = URI.parse("#{@host}#{path}")
      request = (verb == :get ? Net::HTTP::Get : Net::HTTP::Post).new(address)
      headers.merge('Accept' => 'application/json', 'User-Agent' => @agent).each { |name, value| request[name] = value }
      if body
        request['Content-Type'] = 'application/json'
        request.body = body
      end
      line = Net::HTTP.new(address.hostname, address.port)
      line.use_ssl = address.is_a?(URI::HTTPS)
      line.open_timeout = line.read_timeout = line.write_timeout = @timeout
      line.max_retries = 0
      line.start { |open| open.request(request) }
    rescue Timeout::Error
      raise Error.new("no answer from ArabyBot within #{@timeout} seconds", code: 'TIMEOUT')
    rescue SystemCallError, SocketError, IOError, OpenSSL::SSL::SSLError, Net::ProtocolError => e
      raise Error.new("ArabyBot could not be reached: #{e.message}", code: 'NETWORK')
    end

    def answer(response)
      status = response.code.to_i
      body = parse(response.body)
      # 202: WhatsApp stopped answering after the message had left, so it may have arrived.
      return body.merge('uncertain' => true) if status == 202
      return body if (200..299).cover?(status) && body['success'] != false && body['ok'] != false

      raise Error.new(body['message_en'] || body['message'] || "ArabyBot answered HTTP #{status}",
                      code: (body['error_code'] || body['error'] || "HTTP_#{status}").to_s,
                      status: status, body: body, retry_after: seconds(response['Retry-After'] || body['retry_after']))
    end

    def parse(text)
      found = JSON.parse(text.to_s)
      found.is_a?(Hash) ? found : {}
    rescue JSON::ParserError
      {}
    end

    def seconds(value)
      value.to_s.match?(/\A\d+\z/) ? value.to_i : nil
    end
  end
end
