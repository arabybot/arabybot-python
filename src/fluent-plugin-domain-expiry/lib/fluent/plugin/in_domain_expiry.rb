# frozen_string_literal: true

require 'fluent/plugin/input'
require 'fluent/plugin/domain_expiry_registries'

module Fluent
  module Plugin
    # Emits one event for each domain name with the days left until it expires.
    class DomainExpiryInput < Input
      Fluent::Plugin.register_input('domain_expiry', self)

      helpers :timer

      VERSION = '1.0.0'
      PART = /\A(?!-)[a-z0-9-]{1,63}(?<!-)\z/.freeze
      ENDING = /\A(?:[a-z]{2,63}|xn--[a-z0-9-]{2,59})\z/.freeze

      desc 'The tag of the events.'
      config_param :tag, :string, default: 'domain.expiry'
      desc 'The names to watch, such as example.com,shop.example.co.uk. A web address works too.'
      config_param :domains, :array, value_type: :string
      desc 'How often the registries are asked.'
      config_param :interval, :time, default: 43_200
      desc 'Emit only names with this many days left or fewer, and names in trouble. Without it every name is emitted each time.'
      config_param :within_days, :integer, default: nil
      desc 'How long to wait for a registry.'
      config_param :timeout, :time, default: 10
      desc 'Where the list of registries is read. Change it for tests only.'
      config_param :list, :string, default: DomainExpiryRegistries::LIST

      def configure(conf)
        super
        @names = @domains.reject { |text| text.strip.empty? }.map { |text| host_in(text) }.uniq
        raise Fluent::ConfigError, 'domains: give at least one name' if @names.empty?
        raise Fluent::ConfigError, 'interval: ask a registry once an hour at most' if @interval < 3600
      end

      def multi_workers_ready?
        false
      end

      def start
        super
        timer_execute(:domain_expiry_first, 1, repeat: false) { check }
        timer_execute(:domain_expiry, @interval) { check }
      end

      def check
        registries = DomainExpiryRegistries.new(list: @list, timeout: @timeout, agent: "fluent-plugin-domain-expiry/#{VERSION}")
        time = Fluent::EventTime.now
        events = Fluent::MultiEventStream.new
        @names.each do |name|
          record = registries.read(name)
          record['days_left'] = left(record['expires_on'])
          record['status'] = 'expired' if record['status'] == 'ok' && record['days_left'].negative?
          record['watched'] = name
          log.warn 'the registry of this domain did not answer', domain: name if record['status'] == 'unreachable'
          events.add(time, record) if wanted?(record)
        end
        router.emit_stream(@tag, events) unless events.empty?
      rescue StandardError => e
        log.error 'the domains could not be checked', error: e
      end

      private

      def host_in(text)
        host = text.strip.downcase.sub(%r{\A[a-z][a-z0-9+.-]*://}, '').sub(%r{[/?#:].*\z}m, '').chomp('.')
        parts = host.split('.', -1)
        good = parts.length > 1 && host.length < 254 && parts.all? { |part| PART.match?(part) } && ENDING.match?(parts.last)
        return host if good

        raise Fluent::ConfigError, "domains: #{text.inspect} is not a domain name#{'; write it in its xn-- form' unless text.ascii_only?}"
      end

      def left(date)
        date && (Date.parse(date) - Time.now.utc.to_date).to_i
      end

      # A name whose registry did not answer is no news; the log says it.
      def wanted?(record)
        return true if @within_days.nil?

        case record['status']
        when 'ok' then record['days_left'] <= @within_days
        when 'no_date', 'unreachable' then false
        else true
        end
      end
    end
  end
end
