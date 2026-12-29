# frozen_string_literal: true

require 'fastlane/action'
require_relative '../helper/app_links_helper'

module Fastlane
  module Actions
    # Makes sure, before a release, that the links of your website will open the app.
    class CheckAppLinksAction < Action
      DOMAIN = /\A(?=.{4,253}\z)(?:(?!-)[a-z0-9-]{1,63}(?<!-)\.)+[a-z][a-z0-9-]*\z/i.freeze
      FINGERPRINT = /\A(?:\h{2}:?){32}\z/.freeze
      APP_ID = /\A[A-Z0-9]{10}\.[A-Za-z0-9.-]+\z/.freeze

      def self.run(params)
        domains = params[:domains].map { |text| domain(text) }.uniq
        UI.user_error!('domains: give at least one') if domains.empty?
        UI.user_error!('give package_name for Android, app_ids for iOS, or both') if params[:package_name].nil? && params[:app_ids].empty?
        UI.user_error!('fingerprints: they belong to a package_name') if params[:package_name].nil? && params[:fingerprints].any?

        helper = Helper::AppLinksHelper.new(timeout: params[:timeout])
        found = domains.to_h { |name| [name, problems(helper, name, params)] }
        report(found)
        bad = found.count { |_, list| list.any? }
        UI.user_error!("The links of #{bad} of #{found.length} domains would not open the app; the reasons are above") if bad.positive? && params[:fail_on_error]
        found
      end

      def self.problems(helper, name, params)
        list = []
        list += helper.android(name, params[:package_name], params[:fingerprints]) if params[:package_name]
        list += helper.apple(name, params[:app_ids]) if params[:app_ids].any?
        list
      end

      def self.report(found)
        found.each do |name, list|
          list.empty? ? UI.success("#{name}: its links open the app") : list.each { |problem| UI.error(problem) }
        end
      end

      def self.domain(text)
        name = text.to_s.strip.sub(%r{\Ahttps?://}i, '').sub(%r{/.*\z}m, '').downcase
        UI.user_error!("domains: #{text.inspect} is not a domain name") unless DOMAIN.match?(name)
        name
      end

      private_class_method :problems, :report, :domain

      def self.description
        'Checks that assetlinks.json and apple-app-site-association on your website let its links open the app'
      end

      def self.details
        'Reads both files from your live website the way a phone does: over https and without following a redirect. ' \
          'It finds a missing file, a redirect, a wrong content type, broken JSON, a certificate or app ID that is not listed, ' \
          'and stops the release before people get links that open the browser instead of the app.'
      end

      def self.authors
        ['ArabyHost']
      end

      def self.category
        :testing
      end

      def self.available_options
        [
          option(:domains, 'APP_LINKS_DOMAINS', 'The domains whose links open the app. www.example.com and example.com are two', type: Array),
          option(:package_name, 'APP_LINKS_PACKAGE_NAME', 'The Android package name, such as com.example.shop', optional: true),
          option(:fingerprints, 'APP_LINKS_FINGERPRINTS', 'SHA-256 fingerprints that have to be listed. With Play App Signing take the one in Play Console under App integrity',
                 type: Array, default_value: [], verify_block: each(FINGERPRINT, 'fingerprints: write the SHA-256 one, 32 pairs such as 14:6D:E9…')),
          option(:app_ids, 'APP_LINKS_APP_IDS', 'The iOS app IDs: team ID and bundle ID, such as ABCDE12345.com.example.shop',
                 type: Array, default_value: [], verify_block: each(APP_ID, 'app_ids: write the team ID before the bundle ID, such as ABCDE12345.com.example.shop')),
          option(:timeout, 'APP_LINKS_TIMEOUT', 'How many seconds to wait for the website', type: Integer, default_value: 15),
          option(:fail_on_error, 'APP_LINKS_FAIL_ON_ERROR', 'Stop the lane when something is wrong', type: Boolean, default_value: true)
        ]
      end

      def self.option(key, env, text, **more)
        FastlaneCore::ConfigItem.new(key: key, env_name: env, description: text, optional: false, type: String, **more)
      end

      def self.each(pattern, words)
        proc { |list| UI.user_error!(words) unless Array(list).all? { |one| pattern.match?(one.to_s) } }
      end

      private_class_method :option, :each

      def self.return_value
        'A hash with the list of problems for each domain; the lists are empty when everything is right'
      end

      def self.is_supported?(platform)
        %i[ios android].include?(platform)
      end

      def self.example_code
        [
          'check_app_links(
            domains: ["example.com", "www.example.com"],
            package_name: "com.example.shop",
            fingerprints: ["14:6D:E9:83:C5:73:06:50:D8:EE:B9:95:2F:34:FC:64:16:A0:83:42:E6:1D:BE:A8:8A:04:96:B2:3F:CF:44:E5"],
            app_ids: ["ABCDE12345.com.example.shop"]
          )'
        ]
      end
    end
  end
end
