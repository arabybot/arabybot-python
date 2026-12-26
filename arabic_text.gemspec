# frozen_string_literal: true

require_relative "lib/arabic_text/version"

Gem::Specification.new do |spec|
  spec.name        = "arabic_text"
  spec.version     = ArabicText::VERSION
  spec.authors     = ["ArabyBot"]
  spec.email       = ["support@arabybot.com"]
  spec.summary     = "Arabic text for search, and phone numbers of the Arab countries in E.164"
  spec.description = "Finds Arabic words whatever their spelling (alef, yeh, teh marbuta, vowel signs, tatweel, digits) " \
                     "and gives the place in the original text. Reads phone numbers of 22 Arab countries as people write " \
                     "them. No dependencies."
  spec.homepage    = "https://arabybot.com/reports/arabic-search-postgresql?lang=en"
  spec.licenses    = ["MIT", "Apache-2.0"]
  spec.required_ruby_version = ">= 3.2"

  spec.metadata = {
    "source_code_uri" => "https://github.com/arabybot/arabic_text",
    "changelog_uri" => "https://github.com/arabybot/arabic_text/blob/main/CHANGELOG.md",
    "documentation_uri" => "https://www.rubydoc.info/github/arabybot/arabic_text",
    "rubygems_mfa_required" => "true"
  }

  spec.files = Dir["lib/**/*.rb"] + %w[README.md CHANGELOG.md LICENSE NOTICE .yardopts]
end
