# frozen_string_literal: true

module RedmineWhatsappNotifications
  # A phone number as WhatsApp wants it: the country code first, digits only.
  module Phone
    # Arabic and Persian digits, as many phones type them.
    EASTERN = '٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹'
    WESTERN = '01234567890123456789'

    # Returns nil for a number without a country code.
    def self.parse(text)
      digits = text.to_s.tr(EASTERN, WESTERN).gsub(/\D/, '').delete_prefix('00')
      digits if digits.match?(/\A[1-9]\d{7,14}\z/)
    end

    # For the log.
    def self.mask(phone)
      "#{phone[0, 4]}...#{phone[-3..]}"
    end
  end
end
