# frozen_string_literal: true

module RedmineWhatsappNotifications
  # Writes and sends one message, away from the request that caused it.
  class DeliveryJob < ApplicationJob
    queue_as :default
    # The issue or the person was deleted in the meantime.
    discard_on ActiveJob::DeserializationError

    # Not tried again: after a timeout nobody knows whether the first one arrived.
    def perform(kind, user, *subject)
      phone = Phone.parse(user.pref.whatsapp_phone)
      return if phone.nil?

      message = Message.build(kind, user, *subject)
      problem = Gateway.deliver(phone, message.title, message.details)
      Rails.logger.error "WhatsApp: message to #{Phone.mask(phone)} not sent: #{problem}" if problem
    end
  end
end
