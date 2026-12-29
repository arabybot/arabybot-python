# frozen_string_literal: true

require 'json'
require 'net/http'
require 'openssl'
require 'uri'

module Fastlane
  module Helper
    # Reads the two files that let a website open an app, the way a phone reads them: over https, without following
    # a redirect. Every method answers with a list of problems; an empty list means that the links open the app.
    class AppLinksHelper
      ANDROID = '/.well-known/assetlinks.json'
      APPLE = '/.well-known/apple-app-site-association'
      OPENS_LINKS = 'delegate_permission/common.handle_all_urls'
      # Apple leaves a larger file unread.
      APPLE_LIMIT = 128 * 1024

      def initialize(timeout: 15, scheme: 'https')
        @timeout = timeout
        @scheme = scheme
      end

      def android(domain, package_name, fingerprints)
        read(domain, ANDROID, strict_type: true) do |file|
          next ['the file has to be a list, [ … ]'] unless file.is_a?(Array)

          targets = file.select { |one| one.is_a?(Hash) && Array(one['relation']).include?(OPENS_LINKS) }.map { |one| one['target'] }
          mine = targets.select { |one| one.is_a?(Hash) && one['namespace'] == 'android_app' && one['package_name'] == package_name }
          next ["#{package_name} is not in it with the relation #{OPENS_LINKS}"] if mine.empty?

          known = mine.flat_map { |one| Array(one['sha256_cert_fingerprints']) }.map { |one| plain(one) }
          fingerprints.reject { |one| known.include?(plain(one)) }.map { |one| "the certificate #{one[0, 11]}… is not in it for #{package_name}" }
        end
      end

      def apple(domain, app_ids)
        read(domain, APPLE) do |file|
          links = file.is_a?(Hash) ? file['applinks'] : nil
          next ['it has no "applinks" part'] unless links.is_a?(Hash)

          known = apple_ids(links['details'])
          app_ids.reject { |one| known.include?(one) }.map { |one| "#{one} is not in its \"applinks\" part" }
        end
      end

      private

      def plain(fingerprint)
        fingerprint.to_s.delete(':').upcase
      end

      # Today: [{ "appIDs": [...] }]. Before iOS 13: [{ "appID": "..." }], or a hash with the ids as its keys.
      def apple_ids(details)
        return details.keys if details.is_a?(Hash)

        Array(details).grep(Hash).flat_map { |one| Array(one['appIDs']) + Array(one['appID']) }
      end

      def read(domain, path, strict_type: false)
        address = "#{@scheme}://#{domain}#{path}"
        answer = get(URI.parse(address))
        problems = served(answer, strict_type, path)
        problems += yield(JSON.parse(answer.body.to_s.dup.force_encoding(Encoding::UTF_8))) if answer.code == '200'
        problems.map { |problem| "#{address}: #{problem}" }
      rescue JSON::ParserError
        ["#{address}: the file is not valid JSON"]
      rescue OpenSSL::SSL::SSLError => e
        ["#{address}: there is no secure connection with the website (#{e.message})"]
      rescue Timeout::Error, SystemCallError, SocketError, IOError, Net::ProtocolError => e
        ["#{address}: the website did not answer (#{e.message})"]
      end

      def served(answer, strict_type, path)
        case answer
        when Net::HTTPRedirection then return ["it redirects to #{answer['Location']}, and phones do not follow that"]
        when Net::HTTPOK then nil
        else return ["the website answered HTTP #{answer.code}#{', so the file is missing' if answer.code == '404'}"]
        end
        problems = []
        type = answer['Content-Type'].to_s.split(';').first.to_s.strip.downcase
        problems << "it is sent as #{type.empty? ? 'no type' : type}, and Android wants application/json" if strict_type && type != 'application/json'
        problems << "it has #{answer.body.bytesize / 1024} KB, and Apple reads 128 KB at most" if path == APPLE && answer.body.to_s.bytesize > APPLE_LIMIT
        problems
      end

      def get(address)
        request = Net::HTTP::Get.new(address)
        request['Accept'] = 'application/json'
        request['User-Agent'] = "fastlane-plugin-app_links/#{Fastlane::AppLinks::VERSION}"
        line = Net::HTTP.new(address.hostname, address.port)
        line.use_ssl = address.is_a?(URI::HTTPS)
        line.open_timeout = line.read_timeout = @timeout
        # Only the file itself is read to its end: some servers cut the line after an error page.
        catch(:answer) do
          line.start { |open| open.request(request) { |answer| throw(:answer, answer) unless answer.is_a?(Net::HTTPOK) } }
        end
      end
    end
  end
end
