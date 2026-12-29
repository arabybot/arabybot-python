# frozen_string_literal: true

require_relative 'lib/arabybot/version'

Gem::Specification.new do |spec|
  spec.name = 'arabybot'
  spec.version = Arabybot::VERSION
  spec.authors = ['ArabyBot']
  spec.email = ['support@arabybot.com']
  spec.summary = 'WhatsApp messages and sign-in codes for Ruby and Rails, through ArabyBot'
  spec.description = 'Sends approved WhatsApp templates and texts from your own business number and checks sign-in codes over WhatsApp, ' \
                     'through ArabyBot and the official WhatsApp Business API. No dependencies.'
  spec.homepage = 'https://arabybot.com/developers?lang=en'
  spec.license = 'MIT'
  spec.metadata = {
    'source_code_uri' => 'https://github.com/arabybot/arabybot-ruby/tree/main/arabybot',
    'changelog_uri' => 'https://github.com/arabybot/arabybot-ruby/blob/main/arabybot/CHANGELOG.md',
    'bug_tracker_uri' => 'https://github.com/arabybot/arabybot-ruby/issues',
    'rubygems_mfa_required' => 'true'
  }
  spec.required_ruby_version = '>= 2.7'
  spec.files = Dir['lib/**/*.rb', 'README.md', 'CHANGELOG.md', 'LICENSE']
  spec.require_paths = ['lib']
end
