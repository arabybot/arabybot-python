# frozen_string_literal: true

Gem::Specification.new do |spec|
  spec.name = 'fluent-plugin-arabybot'
  spec.version = '1.0.0'
  spec.authors = ['ArabyBot']
  spec.email = ['support@arabybot.com']
  spec.summary = 'Fluentd output plugin that writes to your team on WhatsApp when an event arrives'
  spec.description = 'Sends an approved WhatsApp template through ArabyBot and the official WhatsApp Business API when a matching event reaches Fluentd. ' \
                     'A burst of events becomes one message that says how many there were, and a retry never sends the same message twice.'
  spec.homepage = 'https://arabybot.com/developers?lang=en'
  spec.license = 'MIT'
  spec.metadata = {
    'source_code_uri' => 'https://github.com/arabybot/arabybot-ruby/tree/main/fluent-plugin-arabybot',
    'changelog_uri' => 'https://github.com/arabybot/arabybot-ruby/blob/main/fluent-plugin-arabybot/CHANGELOG.md',
    'bug_tracker_uri' => 'https://github.com/arabybot/arabybot-ruby/issues',
    'rubygems_mfa_required' => 'true'
  }
  spec.required_ruby_version = '>= 2.7'
  spec.files = Dir['lib/**/*.rb', 'README.md', 'CHANGELOG.md', 'LICENSE']
  spec.require_paths = ['lib']
  spec.add_dependency 'arabybot', '~> 1.0'
  spec.add_dependency 'fluentd', '>= 1.14', '< 2'
end
