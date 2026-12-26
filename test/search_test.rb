# frozen_string_literal: true

require "minitest/autorun"
require "arabic_text"

CASES = File.readlines(File.join(__dir__, "cases.tsv"), chomp: true, encoding: "UTF-8").map { |line| line.split("\t", -1) }.freeze

class SearchTest < Minitest::Test
  # Every line holds one spelling that people really type for the same word.
  SAME = [
    %w[أحمد احمد إحمد أَحْمَد أحـــمد ﺃﺣﻤﺪ],
    %w[مدرسة مدرسه مَدْرَسَةٌ],
    %w[على علي علی عَلَى],
    %w[مسؤول مسوول مَسْؤُول],
    %w[شاطئ شاطي شاطى],
    %w[كريم کریم كَرِيم],
    %w[هدى ہدی هُدى],
    %w[الرحمن ٱلرَّحْمَٰنِ],
    %w[2026 ٢٠٢٦ ۲۰۲۶ ２０２６]
  ].freeze

  def test_spellings_of_one_word
    SAME.each { |words| assert_equal 1, words.map { |word| ArabicText.normalize(word) }.uniq.size, words.inspect }
  end

  def test_other_words_stay_apart
    refute_equal ArabicText.normalize("علم"), ArabicText.normalize("عالم")
    refute_equal ArabicText.normalize("سماء"), ArabicText.normalize("سما")
  end

  def test_teh_marbuta_can_stay
    assert_equal "مدرسة", ArabicText.normalize("مَدْرَسَة", teh_marbuta: false)
    refute ArabicText.match?("مدرسة", "مدرسه", teh_marbuta: false)
    assert_nil ArabicText.find("مدرسة", "مدرسه", teh_marbuta: false)
    assert_equal 0..4, ArabicText.find("مدرسة", "مدرسة", teh_marbuta: false)
  end

  def test_spaces_and_latin_letters
    assert_equal "iPhone 15 جديد", ArabicText.normalize("\u00A0iPhone  ١٥\n\u200Fجديد ")
    assert_equal "", ArabicText.normalize(" \u064E ")
  end

  def test_find_gives_the_place_in_the_original
    text = "وصل طلب أحْمَد أمس"
    assert_equal 8..13, ArabicText.find(text, "احمد")
    assert_equal "أحْمَد", text[ArabicText.find(text, "احمد")]
    assert_equal "مُحَمَّـد  أَحْمَدُ", "مُحَمَّـد  أَحْمَدُ"[ArabicText.find("مُحَمَّـد  أَحْمَدُ", "محمد احمد")]
    assert_equal "٢٠٢٦", "عام ٢٠٢٦"[ArabicText.find("عام ٢٠٢٦", "2026")]
  end

  def test_find_nothing
    assert_nil ArabicText.find("وصل الطلب", "احمد")
    assert_nil ArabicText.find("وصل الطلب", "")
    assert_nil ArabicText.find("وصل الطلب", "\u064E")
    assert_nil ArabicText.find("", "احمد")
    refute ArabicText.match?("وصل الطلب", " ")
  end

  def test_find_all
    text = "مدرسة ومدرسه و مَدْرَسَةُ"
    assert_equal ["مدرسة", "مدرسه", "مَدْرَسَةُ"], ArabicText.find_all(text, "مدرسة").map { |place| text[place] }
    # One sign for the whole word, and a word that begins inside it
    assert_equal [0..0], ArabicText.find_all("ﷲ", "الله")
    assert_equal [0..0], ArabicText.find_all("ﷲ", "ل")
  end

  def test_digits
    assert_equal "1,250.75", ArabicText.ascii_digits("١٬٢٥٠٫٧٥")
    assert_equal "٢٠٢٦/١/٥", ArabicText.arabic_digits("2026/1/5")
    assert_equal "۲۰۲۶", ArabicText.persian_digits("2026")
  end

  def test_frozen_and_other_encodings
    assert_equal "احمد", ArabicText.normalize("أحمد".encode("Windows-1256").freeze)
    assert_equal "abc", ArabicText.normalize("abc".encode("US-ASCII"))
  end

  # The answers come from the PostgreSQL extension with the same rules (github.com/arabybot/pg-arabic).
  def test_the_shared_cases
    calls = { "normalize" => :normalize, "strip" => :strip_marks, "ascii" => :ascii_digits, "arabic" => :arabic_digits }
    count = CASES.count do |what, written, _, expected|
      next unless calls.key?(what)

      assert_equal expected, ArabicText.public_send(calls[what], written), "#{what} #{written.inspect}"
    end
    assert_equal 800, count
  end

  # Every word of a normalized text is found in the original, and what stands there is that word.
  def test_find_in_the_shared_cases
    words = CASES.select { |what,| what == "normalize" }.flat_map { |_, text, _, folded| folded.split.map { |word| [text, word] } }
    words.each do |text, word|
      place = ArabicText.find(text, word)
      refute_nil place, "#{word.inspect} in #{text.inspect}"
      assert_includes ArabicText.normalize(text[place]), word
      ArabicText.find_all(text, word).each_cons(2) { |one, two| assert_operator one.end, :<, two.begin }
    end
    assert_operator words.size, :>, 500
  end
end
