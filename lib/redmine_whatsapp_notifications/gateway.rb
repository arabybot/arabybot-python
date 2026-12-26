# frozen_string_literal: true

require 'net/http'

module RedmineWhatsappNotifications
  # Hands one message to ArabyBot, with a template that Meta approved.
  module Gateway
    # Returns nil, or the reason the message was not sent. The key goes to this address only: a redirect is not followed.
    def self.deliver(phone, title, details)
      key = RedmineWhatsappNotifications.key
      return 'the ArabyBot key is missing' if key.blank?

      message = {
        to: phone,
        template: RedmineWhatsappNotifications.setting('template').presence || 'redmine_issue',
        language: RedmineWhatsappNotifications.setting('language').presence || 'en',
        variables: [title, details]
      }
      from = Phone.parse(RedmineWhatsappNotifications.setting('from'))
      message[:from] = from if from

      answer = post(URI(RedmineWhatsappNotifications.api), key, message)
      return if answer.is_a?(Net::HTTPSuccess)

      "ArabyBot answered HTTP #{answer.code}. #{reason(answer.body)}".strip
    rescue Timeout::Error, SystemCallError, SocketError, IOError, OpenSSL::SSL::SSLError, Net::ProtocolError => e
      "ArabyBot could not be reached (#{e.class})"
    end

    def self.post(address, key, message)
      request = Net::HTTP::Post.new(address, 'Authorization' => "Bearer #{key}", 'Content-Type' => 'application/json')
      request.body = message.to_json
      Net::HTTP.start(address.host, address.port, use_ssl: address.scheme == 'https', open_timeout: 5, read_timeout: 15) do |http|
        http.request(request)
      end
    end

    def self.reason(body)
      answer = JSON.parse(body.to_s)
      answer.is_a?(Hash) ? (answer['message_en'] || answer['message'] || answer['error_code']).to_s.squish.truncate(300) : ''
    rescue JSON::ParserError
      ''
    end

    private_class_method :post, :reason
  end
end
