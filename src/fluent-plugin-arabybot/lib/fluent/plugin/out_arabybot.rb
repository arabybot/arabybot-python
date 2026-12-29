# frozen_string_literal: true

require 'socket'
require 'fluent/plugin/output'
require 'arabybot'

module Fluent
  module Plugin
    # Writes to your team on WhatsApp when a matching event arrives.
    class ArabybotOutput < Output
      Fluent::Plugin.register_output('arabybot', self)

      helpers :record_accessor

      VERSION = '1.0.0'
      LIMIT = 1024
      # Counts of a group that never came back are dropped after a day.
      FORGET = 86_400

      desc 'The send key from "Developer tools" in ArabyBot. It starts with abk_.'
      config_param :api_key, :string, secret: true
      desc 'The phones to write to, with their country codes: 201001234567,966501234567'
      config_param :to, :array, value_type: :string
      desc 'The name of a template that Meta approved.'
      config_param :template, :string
      desc "The template's language, such as en or ar."
      config_param :language, :string, default: nil
      desc 'The WhatsApp number to send from, when the account has more than one.'
      config_param :from, :string, default: nil
      desc 'The values of the template, in order: a field ($.message, $.kubernetes.pod_name) or a text with ${tag}, ${time}, ${hostname} and ${count}.'
      config_param :variables, :array, value_type: :string, default: []
      desc 'How long a group stays quiet after a message. Its events are counted meanwhile. 0 switches this off.'
      config_param :quiet, :time, default: 600
      desc 'Longer values are cut to this many characters.'
      config_param :max_length, :integer, default: 300
      desc 'What stands in the message when the event has no such field.'
      config_param :missing, :string, default: '-'
      desc 'How ${time} is written.'
      config_param :time_format, :string, default: '%Y-%m-%d %H:%M:%S %z'
      desc 'Where ArabyBot answers. Change it for tests only.'
      config_param :endpoint, :string, default: 'https://app.arabybot.com'

      config_section :buffer do
        config_set_default :@type, 'memory'
        config_set_default :chunk_keys, ['tag']
        config_set_default :flush_mode, :interval
        config_set_default :flush_interval, 10
        config_set_default :retry_max_interval, 300
        config_set_default :retry_timeout, 3600
        # A refused alert is written to the log; its events are not copied to the disk.
        config_set_default :disable_chunk_backup, true
      end

      def configure(conf)
        super
        raise Fluent::ConfigError, 'api_key: a send key starts with abk_' unless @api_key.start_with?('abk_')
        raise Fluent::ConfigError, 'template: give the name of an approved template' if @template.strip.empty?

        @phones = @to.map { |phone| phone_number(phone) }.uniq
        raise Fluent::ConfigError, 'to: give at least one phone' if @phones.empty?
        raise Fluent::ConfigError, "max_length: choose between 1 and #{LIMIT}" unless (1..LIMIT).cover?(@max_length)

        @values = @variables.map { |value| value.start_with?('$.', '$[') ? record_accessor_create(value) : value }
        @client = client
        @groups = {}
        @lock = Mutex.new
      end

      def multi_workers_ready?
        true
      end

      # One chunk is one message: it shows the first event and says how many there were.
      def write(chunk)
        time, record, count = first_and_count(chunk)
        return if count.zero?

        group = [chunk.metadata.tag, chunk.metadata.variables]
        waiting = take(group, count)
        return if waiting.nil?

        begin
          deliver(body(chunk.metadata.tag, time, record, waiting), "fluentd-#{dump_unique_id_hex(chunk.unique_id)}")
        rescue Fluent::UnrecoverableError
          raise
        rescue StandardError
          give_back(group, waiting - count)
          raise
        end
      end

      private

      # Fluentd repeats a failed chunk itself, so the client asks once.
      def client
        ::Arabybot::Client.new(@api_key, host: @endpoint, timeout: 30, retries: 0, agent: "fluent-plugin-arabybot/#{VERSION}")
      rescue ArgumentError, URI::InvalidURIError => e
        raise Fluent::ConfigError, "endpoint: #{e.message}"
      end

      def phone_number(text)
        digits = text.strip.sub(/\A(\+|00)/, '').gsub(/[\s().-]/, '')
        return digits if digits.match?(/\A[1-9]\d{7,14}\z/)

        raise Fluent::ConfigError, "to: #{text.inspect} is not a phone number with its country code"
      end

      def now
        Fluent::Clock.now
      end

      def first_and_count(chunk)
        time = record = nil
        count = 0
        chunk.each do |at, event|
          time, record = at, event if count.zero?
          count += 1
        end
        [time, record, count]
      end

      # The number of events the next message stands for, or nil while the group is quiet.
      def take(group, count)
        return count if @quiet.zero?

        @lock.synchronize do
          @groups.delete_if { |_, seen| now >= seen[:until] + (seen[:held].zero? ? 0 : FORGET) }
          seen = @groups[group]
          if seen && now < seen[:until]
            seen[:held] += count
            log.debug 'a message went out for this group a moment ago', group: group.first, waiting: seen[:held]
            return nil
          end
          @groups[group] = { until: now + @quiet, held: 0 }
          count + (seen ? seen[:held] : 0)
        end
      end

      # Nothing went out, so the retry of this chunk must not find the group quiet.
      def give_back(group, held)
        return if @quiet.zero?

        @lock.synchronize { @groups[group] = { until: now, held: held + @groups.fetch(group, { held: 0 })[:held] } }
      end

      def body(tag, time, record, count)
        texts = { 'tag' => tag, 'time' => Time.at(time.to_r).strftime(@time_format), 'hostname' => Socket.gethostname, 'count' => count.to_s }
        values = @values.map do |value|
          text = value.respond_to?(:call) ? value.call(record) : value.gsub(/\$\{(tag|time|hostname|count)\}/) { texts[Regexp.last_match(1)] }
          clean(text)
        end
        { template: @template, language: @language, from: @from, variables: values.empty? ? nil : values }
      end

      def clean(value)
        value = JSON.generate(value) if value.is_a?(Hash) || value.is_a?(Array)
        text = value.to_s.dup.force_encoding(Encoding::UTF_8).scrub('?').gsub(/[[:cntrl:]]/, ' ').gsub(/[[:space:]]+/, ' ').strip
        return @missing if text.empty?

        text.length > @max_length ? "#{text[0, @max_length - 1]}…" : text
      end

      # Every phone gets its try. The reference makes a second try of the same chunk harmless:
      # ArabyBot recognises it and does not send the message again.
      def deliver(fields, reference)
        refused = []
        later = nil
        @phones.each_with_index do |phone, place|
          answer = @client.send_template(**fields, to: phone, reference: "#{reference}-#{place}")
          log.warn 'WhatsApp did not confirm this message; it may have arrived', to: hide(phone) if answer['uncertain']
        rescue ::Arabybot::Error => e
          if e.temporary?
            later = e
            log.warn 'the message could not be sent yet', to: hide(phone), code: e.code, reason: e.message
          else
            refused << e
            log.error 'ArabyBot refused the message', to: hide(phone), code: e.code, reason: e.message
          end
        end
        raise later if later
        raise Fluent::UnrecoverableError, "#{refused.first.code}: #{refused.first.message}" if refused.length == @phones.length
      end

      def hide(phone)
        "#{phone[0, 3]}…#{phone[-3, 3]}"
      end
    end
  end
end
