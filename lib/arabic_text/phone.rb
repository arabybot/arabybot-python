# frozen_string_literal: true

module ArabicText
  # A number that fits the numbering plan of its country. That it is in use is something only the network knows.
  #
  # @!attribute [r] e164
  #   @return [String] the international form, `"+201001234567"`
  # @!attribute [r] country
  #   @return [String] the ISO code of the country, `"EG"`
  # @!attribute [r] mobile
  #   @return [Boolean, nil] `nil` where the plan gives the same range to mobiles and landlines (some of Tunisia and
  #     Bahrain)
  PhoneNumber = Data.define(:e164, :country, :mobile) do
    # @return [Boolean] whether the number is certainly a mobile
    def mobile? = mobile == true

    # @return [String] the international form
    def to_s = e164
  end

  # The ISO codes of the 22 countries that {phone} knows.
  COUNTRIES = PLANS.keys.freeze

  module_function

  # Reads a phone number as people write it: Arabic digits, spaces, brackets and dashes, 00 or + or nothing before the
  # code of the country, with the 0 dialled at home or without it.
  #
  # @param written [String]
  # @param country [String, Symbol, nil] the ISO code of the country in which the number was written. Without it, only
  #   numbers that begin with + or 00 are understood; for those it is not used.
  # @return [PhoneNumber, nil] `nil` when it is not a number of these countries, or when the text holds two numbers
  # @example
  #   ArabicText.phone("٠١٠٠ ١٢٣ ٤٥٦٧", "EG").e164    # => "+201001234567"
  #   ArabicText.phone("00966 50 123 4567").country  # => "SA"
  #   ArabicText.phone("02 2391 2345", "EG").mobile? # => false
  #   ArabicText.phone("0100 123 456", "EG")         # => nil
  def phone(written, country = nil)
    digits, international = phone_digits(written)
    return if digits.nil?

    unless international
      home = country && country.to_s.upcase
      found = PLANS.key?(home) && at_home(digits, home)
      return found if found
      return unless digits.start_with?("00")

      digits = digits.delete_prefix("00")
    end
    home, plan = PLANS.find { |_, candidate| digits.start_with?(candidate.code) }
    plan && in_plan([national(digits.delete_prefix(plan.code), plan)], home)
  end

  # The digits of what was written, and whether a + stands before them. Nil when it is no number, or more than one.
  def phone_digits(written)
    line = written.encode(Encoding::UTF_8).gsub(INVISIBLE, "").tr("٫٬", "__")
    line = ascii_digits(line).gsub(/[\t\v-\r\u0085\u00A0\u2000-\u200A\u2028\u2029\u202F\u205F\u3000]/, " ")
    # A long dash is allowed, but it does not stand between two numbers.
    line = line.tr("\u2010-\u2015\u2212", "~").gsub(/\A[ \n]+|[ \n]+\z/, "").sub(/\A(?:tel|whatsapp|sms): */i, "")
    return unless line.match?(%r{\A[0-9 ().+~/\\,;|\n-]*\z})
    return if line.split(%r{[/\\,;|\n]| - }).count { |part| part.count("0-9") > 6 } > 1

    digits = line.delete("^0-9")
    [digits, line.match?(/\A[ (]*\+/)] if digits.length.between?(4, 18)
  end
  private_class_method :phone_digits

  # As the number is dialled inside the country, or with the code of the country but without +.
  def at_home(digits, country)
    plan = PLANS.fetch(country)
    tries = [national(digits, plan)]
    tries << national(digits.delete_prefix(plan.code), plan) if digits.start_with?(plan.code)
    in_plan(tries, country)
  end
  private_class_method :at_home

  # 0100 123 4567 -> 100 123 4567
  def national(digits, plan)
    return digits unless plan.trunk && digits.start_with?("0")

    without = digits.delete_prefix("0")
    digits.match?(plan.any) && !without.match?(plan.any) ? digits : without
  end
  private_class_method :national

  # The first of these numbers that the plan has. A mobile number goes before any other.
  def in_plan(tries, country)
    plan = PLANS.fetch(country)
    number = tries.find { |one| one.match?(plan.mobile) } || tries.find { |one| one.match?(plan.other) }
    return unless number

    mobile = number.match?(plan.mobile)
    mobile = nil if mobile && number.match?(plan.other)
    PhoneNumber.new(e164: "+#{plan.code}#{number}", country: country, mobile: mobile)
  end
  private_class_method :in_plan
end
