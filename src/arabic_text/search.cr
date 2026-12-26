module ArabicText
  # Vowel signs, Quran marks and tatweel.
  private MARKS = /[\x{0610}-\x{061A}\x{0640}\x{064B}-\x{065F}\x{0670}\x{06D6}-\x{06DC}\x{06DF}-\x{06E4}\x{06E7}\x{06E8}\x{06EA}-\x{06ED}\x{08CA}-\x{08E1}\x{08E3}-\x{08FF}]+/
  # Marks of direction and other signs that nobody sees.
  private INVISIBLE = /[\x{061C}\x{00AD}\x{200B}-\x{200F}\x{202A}-\x{202E}\x{2060}-\x{2069}\x{FEFF}]+/
  # The joined shapes that old programs and PDF files write instead of letters.
  private SHAPES = /[\x{FB50}-\x{FDFF}\x{FE70}-\x{FEFC}]/
  private SPACES = /[\t-\r \x{0085}\x{00A0}\x{2000}-\x{200A}\x{2028}\x{2029}\x{202F}\x{205F}\x{3000}]+/

  # Alef with madda, hamza or wasla; alef maksura, Persian yeh, yeh with two dots or hamza; waw with hamza; Persian kaf;
  # two Urdu hehs and the Kurdish ae.
  private LETTERS_FROM = "آأإٱىیېئؤکھہە"
  private LETTERS_TO   = "ااااييييوكههه"
  private DIGITS_FROM  = "٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹０１２３４５６７８９٫٬"
  private DIGITS_TO    = "012345678901234567890123456789.,"

  # One spelling of a text, for comparing and for a search column. It is not for showing: `فاطمة` comes back as `فاطمه`.
  #
  # The forms of alef become `ا`, `ى` and `ئ` become `ي`, `ؤ` becomes `و`, letters of Persian and Urdu keyboards become
  # the Arabic ones, joined shapes become letters, digits become 0-9. Vowel signs, Quran marks and tatweel go, several
  # spaces become one. Latin letters stay as they are. With `teh_marbuta: false`, `ة` stays apart from `ه`.
  #
  # ```
  # ArabicText.normalize("مُحَمَّـد  أَحْمَد") # => "محمد احمد"
  # ```
  def self.normalize(text : String, *, teh_marbuta : Bool = true) : String
    folded = text.gsub(SHAPES) { |sign| sign.unicode_normalize(:nfkc).lchop(' ') }
    folded = folded.gsub(MARKS, "").gsub(INVISIBLE, "").tr(LETTERS_FROM + DIGITS_FROM, LETTERS_TO + DIGITS_TO)
    folded = folded.tr("ة", "ه") if teh_marbuta
    folded.gsub(SPACES, " ").strip(' ')
  end

  # The first place of a word in a text, whatever the spelling of either: the characters of the original text, with the
  # vowel signs that belong to them. The word can also be a part of one, or several words.
  #
  # ```
  # text = "وصل طلب أحْمَد أمس"
  # ArabicText.find(text, "احمد")                # => 8..13
  # text[ArabicText.find(text, "احمد").not_nil!] # => "أحْمَد"
  # ```
  def self.find(text : String, word : String, *, teh_marbuta : Bool = true) : Range(Int32, Int32)?
    find_all(text, word, teh_marbuta: teh_marbuta).first?
  end

  # Every place of a word in a text, as `find` gives the first: from left to right, without overlaps.
  def self.find_all(text : String, word : String, *, teh_marbuta : Bool = true) : Array(Range(Int32, Int32))
    found = [] of Range(Int32, Int32)
    wanted = normalize(word, teh_marbuta: teh_marbuta)
    return found if wanted.empty? || !normalize(text, teh_marbuta: teh_marbuta).includes?(wanted)

    letters = wanted.chars
    signs = text.chars
    folded, places = fold(signs, teh_marbuta)
    (0..folded.size - letters.size).each do |at|
      first = places[at]
      # One sign can hold several letters (ﷲ), so two finds can share it: the second is dropped.
      next if found.last?.try { |place| first <= place.end }
      next unless letters.each_index.all? { |index| folded[at + index] == letters[index] }
      last = places[at + letters.size - 1]
      while (after = signs[last + 1]?) && MARKS.matches?(after.to_s)
        last += 1
      end
      found << (first..last)
    end
    found
  end

  # Whether a word stands in a text, whatever the spelling of either.
  #
  # ```
  # ArabicText.includes?("المَدْرَسَةُ الثانوية", "مدرسه") # => true
  # ```
  def self.includes?(text : String, word : String, *, teh_marbuta : Bool = true) : Bool
    wanted = normalize(word, teh_marbuta: teh_marbuta)
    !wanted.empty? && normalize(text, teh_marbuta: teh_marbuta).includes?(wanted)
  end

  # The text without vowel signs, Quran marks and tatweel. The letters stay as they are, so it can be shown.
  #
  # ```
  # ArabicText.strip_marks("الـعَـرَبِيَّة") # => "العربية"
  # ```
  def self.strip_marks(text : String) : String
    text.gsub(MARKS, "")
  end

  # Arabic and Persian digits as 0-9, with the point and the comma of numbers.
  #
  # ```
  # ArabicText.ascii_digits("١٬٢٥٠٫٧٥") # => "1,250.75"
  # ```
  def self.ascii_digits(text : String) : String
    text.tr(DIGITS_FROM, DIGITS_TO)
  end

  # 0-9 as Arabic digits.
  #
  # ```
  # ArabicText.arabic_digits("2026") # => "٢٠٢٦"
  # ```
  def self.arabic_digits(text : String) : String
    text.tr("0123456789", "٠١٢٣٤٥٦٧٨٩")
  end

  # 0-9 as Persian digits, which Urdu uses too.
  #
  # ```
  # ArabicText.persian_digits("2026") # => "۲۰۲۶"
  # ```
  def self.persian_digits(text : String) : String
    text.tr("0123456789", "۰۱۲۳۴۵۶۷۸۹")
  end

  # The normalized text, and for each of its letters the index of the sign it came from.
  private def self.fold(signs : Array(Char), teh_marbuta : Bool) : {Array(Char), Array(Int32)}
    folded = [] of Char
    places = [] of Int32
    signs.each_with_index do |sign, at|
      letters = SPACES.matches?(sign.to_s) ? " " : normalize(sign.to_s, teh_marbuta: teh_marbuta)
      next if letters == " " && (folded.empty? || folded.last == ' ')
      letters.each_char do |letter|
        folded << letter
        places << at
      end
    end
    {folded, places}
  end
end
