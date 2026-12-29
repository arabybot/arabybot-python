# frozen_string_literal: true

require 'json'
require 'net/http'
require 'openssl'
require 'time'
require 'uri'

module Fluent
  module Plugin
    # Asks each domain's own registry over RDAP, the public service that replaced WHOIS. No key and no account.
    # One of these serves one round.
    class DomainExpiryRegistries
      # The list, kept by IANA, of the registry that answers for each ending.
      LIST = 'https://data.iana.org/rdap/dns.json'
      # What a registry says about a domain that does not work or is about to be lost. The worst comes first.
      TROUBLE = {
        'pending_delete' => ['pending delete'],
        'redemption' => ['redemption period', 'pending restore'],
        'on_hold' => ['client hold', 'server hold']
      }.freeze
      # Many countries, and .edu, publish nothing over RDAP. An ending of any other kind that is not in the list does not exist.
      UNLISTED = /\A(?:[a-z]{2}|xn--.+|edu|mil)\z/.freeze

      def initialize(list: LIST, timeout: 10, agent: 'fluent-plugin-domain-expiry')
        @list = list
        @timeout = timeout
        @agent = agent
        @silent = {}
      end

      # { 'domain', 'status', 'expires_on', 'registrar' } for "shop.example.co.uk".
      def read(name)
        servers = (@servers ||= read_list)
        return nothing(name, 'unreachable') if servers.empty?

        labels = name.split('.')
        server = servers[labels.last]
        return nothing(name, UNLISTED.match?(labels.last) ? 'no_date' : 'not_found') unless server

        found = nothing(name, 'not_found')
        # shop.example.co.uk: first co.uk, which is nobody's domain, then example.co.uk. Some registries answer for
        # co.uk too, without a date, so such an answer is only taken when no longer name has one.
        (2..[labels.length, 4].min).each do |take|
          return nothing(name, 'unreachable') if @silent[server]

          domain = labels.last(take).join('.')
          code, answer = get("#{server}domain/#{domain}")
          next if [400, 404, 422].include?(code)

          if code != 200
            @silent[server] = true
            return nothing(name, 'unreachable')
          end
          next unless answer['objectClassName'] == 'domain'

          found = details(domain, answer)
          break if found['expires_on']
        end
        found
      end

      private

      def nothing(name, status)
        { 'domain' => name, 'status' => status, 'expires_on' => nil, 'registrar' => nil }
      end

      def read_list
        code, answer = get(@list)
        return {} unless code == 200

        array(answer['services']).each_with_object({}) do |service, servers|
          address = array(array(service)[1]).find { |one| one.to_s.start_with?('https://', 'http://127.0.0.1') }
          array(array(service)[0]).each { |ending| servers[ending.to_s.downcase] = "#{address.chomp('/')}/" } if address
        end
      end

      def details(domain, answer)
        event = array(answer['events']).find { |one| one.is_a?(Hash) && one['eventAction'] == 'expiration' }
        date = day(event && event['eventDate'])
        states = array(answer['status']).map { |state| state.to_s.downcase }
        trouble = TROUBLE.find { |_, words| (words & states).any? }
        { 'domain' => domain, 'status' => trouble ? trouble.first : (date ? 'ok' : 'no_date'), 'expires_on' => date, 'registrar' => registrar(answer) }
      end

      def day(text)
        text && Time.parse(text).utc.strftime('%Y-%m-%d')
      rescue ArgumentError
        nil
      end

      def registrar(answer)
        entity = array(answer['entities']).find { |one| one.is_a?(Hash) && array(one['roles']).include?('registrar') }
        line = entity && array(array(entity['vcardArray'])[1]).find { |one| array(one).first == 'fn' }
        name = line && line[3]
        name.is_a?(String) && !name.strip.empty? ? name.strip[0, 100] : nil
      end

      def array(value)
        value.is_a?(Array) ? value : []
      end

      def get(address, hops = 3)
        address = URI.parse(address)
        request = Net::HTTP::Get.new(address)
        request['Accept'] = 'application/rdap+json, application/json'
        request['User-Agent'] = @agent
        line = Net::HTTP.new(address.hostname, address.port)
        line.use_ssl = address.is_a?(URI::HTTPS)
        line.open_timeout = line.read_timeout = @timeout
        # The page that comes with a 404 is left unread: the .com registry cuts the line after it, which looks like an error.
        answer = catch(:answer) do
          line.start { |open| open.request(request) { |found| throw(:answer, found) unless found.is_a?(Net::HTTPOK) } }
        end
        if answer.is_a?(Net::HTTPRedirection) && answer['Location'] && hops.positive?
          return get(URI.join(address, answer['Location']).to_s, hops - 1)
        end

        code = answer.code.to_i
        body = code == 200 ? JSON.parse(answer.body) : {}
        body.is_a?(Hash) ? [code, body] : [0, {}]
      rescue Timeout::Error, SystemCallError, SocketError, IOError, OpenSSL::SSL::SSLError, Net::ProtocolError, JSON::ParserError, URI::Error
        [0, {}]
      end
    end
  end
end
