# frozen_string_literal: true

module ArabicText
  # Vowel signs, Quran marks and tatweel.
  MARKS = /[\u0610-\u061A\u0640\u064B-\u065F\u0670\u06D6-\u06DC\u06DF-\u06E4\u06E7\u06E8\u06EA-\u06ED\u08CA-\u08E1\u08E3-\u08FF]+/
  # Marks of direction and other signs that nobody sees.
  INVISIBLE = /[\u061C\u00AD\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF]+/
  # The joined shapes that old programs and PDF files write instead of letters.
  SHAPES = /[\uFB50-\uFDFF\uFE70-\uFEFC]/
  SPACES = /[\t-\r \u0085\u00A0\u2000-\u200A\u2028\u2029\u202F\u205F\u3000]+/

  # Alef with madda, hamza or wasla; alef maksura, Persian yeh, yeh with two dots or hamza; waw with hamza; Persian kaf;
  # two Urdu hehs and the Kurdish ae.
  LETTERS_FROM = "آأإٱىیېئؤکھہە"
  LETTERS_TO   = "ااااييييوكههه"
  DIGITS_FROM  = "٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹０１２３４５６７８９٫٬"
  DIGITS_TO    = "012345678901234567890123456789.,"
  private_constant :MARKS, :INVISIBLE, :SHAPES, :SPACES, :LETTERS_FROM, :LETTERS_TO, :DIGITS_FROM, :DIGITS_TO

  module_function

  # One spelling of a text, for comparing and for a search column. Not for showing: `فاطمة` comes back as `فاطمه`.
  #
  # The forms of alef become `ا`, `ى` and `ئ` become `ي`, `ؤ` becomes `و`, letters of Persian and Urdu keyboards become
  # the Arabic ones, joined shapes become letters, digits become 0-9. Vowel signs, Quran marks and tatweel go, several
  # spaces become one. Latin letters stay as they are.
  #
  # @param text [String]
  # @param teh_marbuta [Boolean] `false` keeps `ة` apart from `ه`
  # @return [String]
  # @example
  #   ArabicText.normalize("مُحَمَّـد  أَحْمَد") # => "محمد احمد"
  def normalize(text, teh_marbuta: true)
    folded = text.encode(Encoding::UTF_8)
    folded = folded.gsub(SHAPES) { |sign| sign.unicode_normalize(:nfkc).delete_prefix(" ") } if folded.match?(SHAPES)
    folded = folded.gsub(MARKS, "").gsub(INVISIBLE, "").tr(LETTERS_FROM + DIGITS_FROM, LETTERS_TO + DIGITS_TO)
    folded = folded.tr("ة", "ه") if teh_marbuta
    folded.gsub(SPACES, " ").gsub(/\A | \z/, "")
  end

  # The first place of a word in a text, whatever the spelling of either.
  #
  # @param text [String] the text to search in
  # @param word [String] a word, a part of one, or several words
  # @param teh_marbuta [Boolean] see {normalize}
  # @return [Range, nil] the characters of the original text, with the vowel signs that belong to them
  # @example
  #   text = "وصل طلب أحْمَد أمس"
  #   ArabicText.find(text, "احمد")       # => 8..13
  #   text[ArabicText.find(text, "احمد")] # => "أحْمَد"
  def find(text, word, teh_marbuta: true)
    find_all(text, word, teh_marbuta: teh_marbuta).first
  end

  # Every place of a word in a text, as {find} gives the first.
  #
  # @return [Array<Range>] from left to right, without overlaps
  def find_all(text, word, teh_marbuta: true)
    wanted = normalize(word, teh_marbuta: teh_marbuta)
    return [] if wanted.empty? || !normalize(text, teh_marbuta: teh_marbuta).include?(wanted)

    signs = text.encode(Encoding::UTF_8).chars
    folded, places = fold(signs, teh_marbuta)
    found = []
    from = 0
    while (at = folded.index(wanted, from))
      first = places[at]
      last = places[at + wanted.length - 1]
      last += 1 while signs[last + 1]&.match?(MARKS)
      # One sign can hold several letters (ﷲ), so two finds can share it: the second is dropped.
      found << (first..last) unless found.any? && first <= found.last.end
      from = at + wanted.length
    end
    found
  end

  # Whether a word stands in a text, whatever the spelling of either.
  #
  # @return [Boolean]
  # @example
  #   ArabicText.match?("المَدْرَسَةُ الثانوية", "مدرسه") # => true
  def match?(text, word, teh_marbuta: true)
    wanted = normalize(word, teh_marbuta: teh_marbuta)
    !wanted.empty? && normalize(text, teh_marbuta: teh_marbuta).include?(wanted)
  end

  # The text without vowel signs, Quran marks and tatweel. The letters stay as they are, so it can be shown.
  #
  # @return [String]
  # @example
  #   ArabicText.strip_marks("الـعَـرَبِيَّة") # => "العربية"
  def strip_marks(text)
    text.encode(Encoding::UTF_8).gsub(MARKS, "")
  end

  # Arabic and Persian digits as 0-9, with the point and the comma of numbers.
  #
  # @return [String]
  # @example
  #   ArabicText.ascii_digits("١٬٢٥٠٫٧٥") # => "1,250.75"
  def ascii_digits(text)
    text.encode(Encoding::UTF_8).tr(DIGITS_FROM, DIGITS_TO)
  end

  # 0-9 as Arabic digits.
  #
  # @return [String]
  # @example
  #   ArabicText.arabic_digits("2026") # => "٢٠٢٦"
  def arabic_digits(text)
    text.encode(Encoding::UTF_8).tr("0-9", "٠-٩")
  end

  # 0-9 as Persian digits, which Urdu uses too.
  #
  # @return [String]
  # @example
  #   ArabicText.persian_digits("2026") # => "۲۰۲۶"
  def persian_digits(text)
    text.encode(Encoding::UTF_8).tr("0-9", "۰-۹")
  end

  # The normalized text, and for each of its letters the index of the sign it came from.
  def fold(signs, teh_marbuta)
    folded = +""
    places = []
    signs.each_with_index do |sign, at|
      letters = sign.match?(SPACES) ? " " : normalize(sign, teh_marbuta: teh_marbuta)
      letters = "" if letters == " " && (folded.empty? || folded.end_with?(" "))
      folded << letters
      letters.length.times { places << at }
    end
    [folded, places]
  end
  private_class_method :fold
end
