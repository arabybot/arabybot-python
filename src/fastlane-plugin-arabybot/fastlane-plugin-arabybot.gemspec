# frozen_string_literal: true

require_relative 'lib/fastlane/plugin/arabybot/version'

Gem::Specification.new do |spec|
  spec.name = 'fastlane-plugin-arabybot'
  spec.version = Fastlane::Arabybot::VERSION
  spec.authors = ['ArabyBot']
  spec.email = ['support@arabybot.com']
  spec.summary = 'Tells your team on WhatsApp that a build is ready, was released or failed'
  spec.description = 'A fastlane action that writes to your team on WhatsApp from a lane: a new build for the testers, a release in the store, or a lane that failed. ' \
                     'It sends an approved template from your own business number through ArabyBot and the official WhatsApp Business API.'
  spec.homepage = 'https://arabybot.com/developers?lang=en'
  spec.license = 'MIT'
  spec.metadata = {
    'source_code_uri' => 'https://github.com/arabybot/arabybot-ruby/tree/main/fastlane-plugin-arabybot',
    'changelog_uri' => 'https://github.com/arabybot/arabybot-ruby/blob/main/fastlane-plugin-arabybot/CHANGELOG.md',
    'bug_tracker_uri' => 'https://github.com/arabybot/arabybot-ruby/issues',
    'rubygems_mfa_required' => 'true'
  }
  spec.required_ruby_version = '>= 2.7'
  spec.files = Dir['lib/**/*.rb', 'README.md', 'CHANGELOG.md', 'LICENSE']
  spec.require_paths = ['lib']
  spec.add_dependency 'arabybot', '~> 1.0'
end
