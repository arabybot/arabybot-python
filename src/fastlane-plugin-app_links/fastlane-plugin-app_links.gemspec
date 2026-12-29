# frozen_string_literal: true

require_relative 'lib/fastlane/plugin/app_links/version'

Gem::Specification.new do |spec|
  spec.name = 'fastlane-plugin-app_links'
  spec.version = Fastlane::AppLinks::VERSION
  spec.authors = ['ArabyHost']
  spec.email = ['support@arabyhost.com']
  spec.summary = 'Checks before a release that the links of your website will open the app'
  spec.description = 'A fastlane action that reads assetlinks.json (Android App Links) and apple-app-site-association (iOS Universal Links) from your live website ' \
                     'the way a phone does, and stops the release when a link would open the browser instead of the app.'
  spec.homepage = 'https://arabyhost.com/en/'
  spec.license = 'MIT'
  spec.metadata = {
    'source_code_uri' => 'https://github.com/arabyhost/arabyhost-ruby/tree/main/fastlane-plugin-app_links',
    'changelog_uri' => 'https://github.com/arabyhost/arabyhost-ruby/blob/main/fastlane-plugin-app_links/CHANGELOG.md',
    'bug_tracker_uri' => 'https://github.com/arabyhost/arabyhost-ruby/issues',
    'rubygems_mfa_required' => 'true'
  }
  spec.required_ruby_version = '>= 2.7'
  spec.files = Dir['lib/**/*.rb', 'README.md', 'CHANGELOG.md', 'LICENSE']
  spec.require_paths = ['lib']
end
