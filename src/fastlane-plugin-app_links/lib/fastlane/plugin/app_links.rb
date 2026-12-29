# frozen_string_literal: true

require 'fastlane/plugin/app_links/version'

module Fastlane
  module AppLinks
    def self.all_classes
      Dir[File.expand_path('app_links/{actions,helper}/*.rb', __dir__)].sort
    end
  end
end

Fastlane::AppLinks.all_classes.each { |file| require file }
