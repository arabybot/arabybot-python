# frozen_string_literal: true

require "minitest/autorun"
require "arabic_text"

class PhoneTest < Minitest::Test
  # One mobile number of each country as it is written there, and in the international form.
  MOBILES = {
    "EG" => ["0100 123 4567", "+201001234567"], "SA" => ["050 123 4567", "+966501234567"],
    "AE" => ["050 123 4567", "+971501234567"], "KW" => ["5001 2345", "+96550012345"],
    "QA" => ["3312 3456", "+97433123456"], "BH" => ["3600 1234", "+97336001234"],
    "OM" => ["9212 3456", "+96892123456"], "JO" => ["079 012 3456", "+962790123456"],
    "LB" => ["71 123 456", "+96171123456"], "SY" => ["0944 567 890", "+963944567890"],
    "IQ" => ["0791 234 5678", "+9647912345678"], "PS" => ["0599 123 456", "+970599123456"],
    "YE" => ["0712 345 678", "+967712345678"], "SD" => ["091 123 1234", "+249911231234"],
    "LY" => ["091 234 5678", "+218912345678"], "TN" => ["20 123 456", "+21620123456"],
    "DZ" => ["0551 23 45 67", "+213551234567"], "MA" => ["0650-123456", "+212650123456"],
    "MR" => ["22 12 34 56", "+22222123456"], "SO" => ["7 1123456", "+25271123456"],
    "DJ" => ["77 83 10 01", "+25377831001"], "KM" => ["321 23 45", "+2693212345"]
  }.freeze

  def test_a_mobile_of_each_country
    assert_equal ArabicText::COUNTRIES.sort, MOBILES.keys.sort
    MOBILES.each do |country, (home, e164)|
      code_only = e164.delete_prefix("+")
      [[home, country], [ArabicText.arabic_digits(home), country], [code_only, country], [e164, nil], ["00#{code_only}", nil]].each do |written, where|
        number = ArabicText.phone(written, where)
        refute_nil number, "#{written} in #{where.inspect}"
        assert_equal [e164, country, true], [number.e164, number.country, number.mobile], written
      end
    end
  end

  def test_the_zero_dialled_at_home
    assert_equal "+201001234567", ArabicText.phone("1001234567", "EG").e164
    assert_equal "+201001234567", ArabicText.phone("+20 (0) 100 123 4567").e164
    assert_equal "+20223912345", ArabicText.phone("02 2391 2345", "EG").e164
  end

  def test_mobile_or_not
    assert_equal true, ArabicText.phone("0100 123 4567", "EG").mobile
    assert_equal false, ArabicText.phone("02 2391 2345", "EG").mobile
    # In Tunisia 31 1xx xxx stands in the plan of landlines and in the one of mobiles
    either = ArabicText.phone("31 100 000", "TN")
    assert_nil either.mobile
    refute_predicate either, :mobile?
  end

  def test_not_a_number
    ["0100 123 456", "0100 123 45678", "0190 123 4567", "call me", "", "12", "0100x1234567", "+44 7400 123456"].each do |written|
      assert_nil ArabicText.phone(written, "EG"), written
    end
    assert_nil ArabicText.phone("0100 123 4567")
    assert_nil ArabicText.phone("0100 123 4567", "FR")
  end

  def test_two_numbers_in_one_field
    assert_nil ArabicText.phone("0100 123 4567 / 0111 222 3333", "EG")
    assert_nil ArabicText.phone("0100 123 4567\n0111 222 3333", "EG")
    assert_equal "+201001234567", ArabicText.phone("tel:0100-123-4567\n", "EG").e164
  end

  def test_the_country
    assert_equal "SA", ArabicText.phone("0501234567", :sa).country
    # A number with its own code needs no country, and a wrong one does no harm
    assert_equal "SA", ArabicText.phone("+966501234567", "EG").country
    assert_equal "+966501234567", ArabicText.phone("00966501234567", "FR").to_s
  end

  # The answers come from the PostgreSQL extension with the same rules (github.com/arabybot/pg-arabic).
  def test_the_shared_cases
    lines = File.readlines(File.join(__dir__, "cases.tsv"), chomp: true, encoding: "UTF-8").map { |line| line.split("\t", -1) }
    kinds = { true => "mobile", false => "other", nil => "either" }
    count = lines.count do |what, written, country, expected|
      next unless what == "phone"

      number = ArabicText.phone(written, country)
      assert_equal expected, number ? "#{number.country} #{number.e164} #{kinds[number.mobile]}" : "", "#{written.inspect} #{country}"
    end
    assert_equal 1300, count
  end
end
