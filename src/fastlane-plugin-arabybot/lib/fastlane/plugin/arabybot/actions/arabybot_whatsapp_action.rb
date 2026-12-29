# frozen_string_literal: true

require 'arabybot'
require 'fastlane/action'
require 'securerandom'

module Fastlane
  module Actions
    module SharedValues
      ARABYBOT_WHATSAPP_MESSAGES = :ARABYBOT_WHATSAPP_MESSAGES
    end

    # Writes to the team on WhatsApp from a lane.
    class ArabybotWhatsappAction < Action
      LONGEST = 1024

      def self.run(params)
        phones = params[:to].map { |phone| number(phone) }.uniq
        UI.user_error!('to: give at least one phone') if phones.empty?
        client = ::Arabybot::Client.new(params[:api_key], host: params[:host], agent: "fastlane-plugin-arabybot/#{Fastlane::Arabybot::VERSION}")
        reference = params[:reference] || "fastlane-#{SecureRandom.hex(8)}"
        values = params[:variables].map { |value| clean(value) }
        failed = []
        sent = phones.each_with_object({}) do |phone, done|
          done[phone] = deliver(client, phone, params, values, "#{reference[0, 80]}-#{phone}")
        rescue ::Arabybot::Error => e
          failed << "#{hide(phone)}: #{e.code}, #{e.message}"
        end
        Actions.lane_context[SharedValues::ARABYBOT_WHATSAPP_MESSAGES] = sent
        report(failed, params[:fail_on_error])
        sent
      end

      def self.deliver(client, phone, params, values, reference)
        answer = client.send_template(to: phone, template: params[:template], language: params[:language], from: params[:from],
                                      variables: values.empty? ? nil : values, reference: reference)
        if answer['uncertain']
          UI.important("WhatsApp did not confirm the message to #{hide(phone)}; it may have arrived")
        elsif answer['duplicate']
          UI.message("This message went to #{hide(phone)} before, so it was not sent again")
        else
          UI.success("WhatsApp message to #{hide(phone)}: #{answer['status']}")
        end
        answer['id']
      end

      def self.report(failed, stop)
        failed.each { |line| UI.error("WhatsApp message not sent to #{line}") }
        UI.user_error!('A WhatsApp message could not be sent; the reason is above') if stop && failed.any?
      end

      def self.number(text)
        digits = text.to_s.strip.sub(/\A(\+|00)/, '').gsub(/[\s().-]/, '')
        UI.user_error!("to: #{text.inspect} is not a phone number with its country code") unless digits.match?(/\A[1-9]\d{7,14}\z/)
        digits
      end

      # A template refuses line breaks and empty values.
      def self.clean(value)
        text = value.to_s.gsub(/[[:cntrl:]]/, ' ').gsub(/[[:space:]]+/, ' ').strip
        return '-' if text.empty?

        text.length > LONGEST ? "#{text[0, LONGEST - 1]}…" : text
      end

      def self.hide(phone)
        "#{phone[0, 3]}…#{phone[-3, 3]}"
      end

      private_class_method :deliver, :report, :number, :clean, :hide

      def self.description
        'Tells your team on WhatsApp that a build is ready, was released or failed'
      end

      def self.details
        'The message is a template that Meta approved, so it arrives at any hour, from your own business number through ArabyBot ' \
          '(https://arabybot.com/?lang=en). A message that fails is reported in the log and does not stop the lane.'
      end

      def self.authors
        ['ArabyBot']
      end

      def self.category
        :notifications
      end

      def self.available_options
        [
          option(:api_key, 'ARABYBOT_KEY', 'The send key from "Developer tools" in ArabyBot. It starts with abk_', sensitive: true,
                 verify_block: proc { |value| UI.user_error!('api_key: a send key starts with abk_') unless value.start_with?('abk_') }),
          option(:to, 'ARABYBOT_TO', 'The phones to write to, with their country codes', type: Array),
          option(:template, 'ARABYBOT_TEMPLATE', 'The name of an approved template'),
          option(:variables, 'ARABYBOT_VARIABLES', 'The values of the template, in order', type: Array, default_value: []),
          option(:language, 'ARABYBOT_LANGUAGE', "The template's language, such as en or ar", optional: true),
          option(:from, 'ARABYBOT_FROM', 'The WhatsApp number to send from, when the account has more than one', optional: true),
          option(:reference, 'ARABYBOT_REFERENCE', 'Your own name for this message. The same one never sends twice, also when the lane runs again', optional: true),
          option(:fail_on_error, 'ARABYBOT_FAIL_ON_ERROR', 'Stop the lane when a message cannot be sent', type: Boolean, default_value: false),
          option(:host, 'ARABYBOT_HOST', 'Where ArabyBot answers. Change it for tests only', default_value: 'https://app.arabybot.com')
        ]
      end

      def self.option(key, env, text, **more)
        FastlaneCore::ConfigItem.new(key: key, env_name: env, description: text, optional: false, type: String, **more)
      end
      private_class_method :option

      def self.output
        [['ARABYBOT_WHATSAPP_MESSAGES', 'The id of the message for each phone']]
      end

      def self.return_value
        'A hash with the id of the message for each phone that accepted it'
      end

      def self.is_supported?(_platform)
        true
      end

      def self.example_code
        [
          'arabybot_whatsapp(
            to: ["201001234567", "966501234567"],
            template: "build_result",
            variables: ["Nile Shop 2.4.0 is on TestFlight", "Build 311, made from main"]
          )',
          'error do |lane, exception|
            arabybot_whatsapp(
              to: "201001234567",
              template: "build_result",
              language: "ar",
              variables: ["#{lane} failed", exception.message]
            )
          end'
        ]
      end
    end
  end
end
