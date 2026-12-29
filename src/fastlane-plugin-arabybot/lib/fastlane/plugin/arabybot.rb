# frozen_string_literal: true

require 'fastlane/plugin/arabybot/version'

module Fastlane
  module Arabybot
    def self.all_classes
      Dir[File.expand_path('arabybot/actions/*.rb', __dir__)]
    end
  end
end

Fastlane::Arabybot.all_classes.each { |file| require file }
