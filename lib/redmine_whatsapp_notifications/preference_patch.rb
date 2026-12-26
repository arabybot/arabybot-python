# frozen_string_literal: true

module RedmineWhatsappNotifications
  # Two more preferences of a person: the number, and what to send to it.
  module PreferencePatch
    CHOICES = %w[none mine all].freeze

    def whatsapp_phone
      self[:whatsapp_phone]
    end

    def whatsapp_phone=(value)
      self[:whatsapp_phone] = value.to_s.strip.first(40)
    end

    def whatsapp_notify
      CHOICES.include?(self[:whatsapp_notify]) ? self[:whatsapp_notify] : 'none'
    end

    def whatsapp_notify=(value)
      self[:whatsapp_notify] = CHOICES.include?(value) ? value : 'none'
    end
  end
end
