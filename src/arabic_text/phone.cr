module ArabicText
  # A number that fits the numbering plan of its country. That it is in use is something only the network knows.
  struct PhoneNumber
    # The international form, `"+201001234567"`.
    getter e164 : String
    # The ISO code of the country, `"EG"`.
    getter country : String
    # Whether it is a mobile number, or `nil` where the plan gives the same range to mobiles and landlines: some of
    # Tunisia and Bahrain.
    getter mobile : Bool?

    # :nodoc:
    def initialize(@e164, @country, @mobile)
    end

    # Whether the number is certainly a mobile.
    def mobile? : Bool
      mobile == true
    end

    # Writes the international form.
    def to_s(io : IO) : Nil
      io << e164
    end
  end

  # The ISO codes of the 22 countries that `phone` knows.
  COUNTRIES = PLANS.keys

  # Reads a phone number as people write it: Arabic digits, spaces, brackets and dashes, 00 or + or nothing before the
  # code of the country, with the 0 dialled at home or without it.
  #
  # *country* is the ISO code of the country in which the number was written. Without it, only numbers that begin with +
  # or 00 are understood; for those it is not used. The answer is `nil` when the text is not a number of these countries,
  # or when it holds two numbers.
  #
  # ```
  # ArabicText.phone("٠١٠٠ ١٢٣ ٤٥٦٧", "EG").to_s          # => "+201001234567"
  # ArabicText.phone("00966 50 123 4567").try(&.country)  # => "SA"
  # ArabicText.phone("02 2391 2345", "EG").try(&.mobile?) # => false
  # ArabicText.phone("0100 123 456", "EG")                # => nil
  # ```
  def self.phone(written : String, country : String? = nil) : PhoneNumber?
    digits, international = phone_digits(written) || return
    unless international
      home = country.try(&.upcase) || ""
      if plan = PLANS[home]?
        # As the number is dialled inside the country, or with the code of the country but without +
        tries = [national(digits, plan)]
        tries << national(digits.lchop(plan.code), plan) if digits.starts_with?(plan.code)
        found = in_plan(tries, home)
        return found if found
      end
      return unless digits.starts_with?("00")
      digits = digits.lchop("00")
    end
    PLANS.each do |code, plan|
      return in_plan([national(digits.lchop(plan.code), plan)], code) if digits.starts_with?(plan.code)
    end
    nil
  end

  # The digits of what was written, and whether a + stands before them. Nil when it is no number, or more than one.
  private def self.phone_digits(written : String) : {String, Bool}?
    line = ascii_digits(written.gsub(INVISIBLE, "").tr("٫٬", "__"))
    line = line.gsub(SPACES) { |spaces| spaces.includes?('\n') ? "\n" : " " }
    # A long dash is allowed, but it does not stand between two numbers.
    line = line.tr("\u2010\u2011\u2012\u2013\u2014\u2015\u2212", "~").strip(" \n").sub(/\A(?:tel|whatsapp|sms): */i, "")
    return unless line.matches?(/\A[0-9 ().+~\/\\,;|\n-]*\z/)
    return if line.split(/[\/\\,;|\n]| - /).count { |part| part.count("0-9") > 6 } > 1

    digits = line.delete("^0-9")
    {digits, line.matches?(/\A[ (]*\+/)} if 4 <= digits.size <= 18
  end

  # 0100 123 4567 -> 100 123 4567
  private def self.national(digits : String, plan : Plan) : String
    return digits unless plan.trunk && digits.starts_with?('0')
    without = digits.lchop('0')
    plan.any.matches?(digits) && !plan.any.matches?(without) ? digits : without
  end

  # The first of these numbers that the plan has. A mobile number goes before any other.
  private def self.in_plan(tries : Array(String), country : String) : PhoneNumber?
    plan = PLANS[country]
    if number = tries.find { |one| plan.mobile.matches?(one) }
      PhoneNumber.new("+#{plan.code}#{number}", country, plan.other.matches?(number) ? nil : true)
    elsif number = tries.find { |one| plan.other.matches?(one) }
      PhoneNumber.new("+#{plan.code}#{number}", country, false)
    end
  end
end
