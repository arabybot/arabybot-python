# frozen_string_literal: true

Gem::Specification.new do |spec|
  spec.name = 'fluent-plugin-domain-expiry'
  spec.version = '1.0.0'
  spec.authors = ['ArabyHost']
  spec.email = ['support@arabyhost.com']
  spec.summary = 'Fluentd input plugin that reports how many days are left until your domain names expire'
  spec.description = 'Asks the registry of each domain name over RDAP, without a key, and emits its expiry date, the days left, its registrar and its state, ' \
                     'so an alert can go out before a domain is lost.'
  spec.homepage = 'https://arabyhost.com/en/domains/'
  spec.license = 'MIT'
  spec.metadata = {
    'source_code_uri' => 'https://github.com/arabyhost/arabyhost-ruby/tree/main/fluent-plugin-domain-expiry',
    'changelog_uri' => 'https://github.com/arabyhost/arabyhost-ruby/blob/main/fluent-plugin-domain-expiry/CHANGELOG.md',
    'bug_tracker_uri' => 'https://github.com/arabyhost/arabyhost-ruby/issues',
    'rubygems_mfa_required' => 'true'
  }
  spec.required_ruby_version = '>= 2.7'
  spec.files = Dir['lib/**/*.rb', 'README.md', 'CHANGELOG.md', 'LICENSE']
  spec.require_paths = ['lib']
  spec.add_dependency 'fluentd', '>= 1.14', '< 2'
end
