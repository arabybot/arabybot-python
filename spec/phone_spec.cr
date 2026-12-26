require "./spec_helper"

# One mobile number of each country as it is written there, and in the international form
MOBILES = {
  "EG" => {"0100 123 4567", "+201001234567"}, "SA" => {"050 123 4567", "+966501234567"},
  "AE" => {"050 123 4567", "+971501234567"}, "KW" => {"5001 2345", "+96550012345"},
  "QA" => {"3312 3456", "+97433123456"}, "BH" => {"3600 1234", "+97336001234"},
  "OM" => {"9212 3456", "+96892123456"}, "JO" => {"079 012 3456", "+962790123456"},
  "LB" => {"71 123 456", "+96171123456"}, "SY" => {"0944 567 890", "+963944567890"},
  "IQ" => {"0791 234 5678", "+9647912345678"}, "PS" => {"0599 123 456", "+970599123456"},
  "YE" => {"0712 345 678", "+967712345678"}, "SD" => {"091 123 1234", "+249911231234"},
  "LY" => {"091 234 5678", "+218912345678"}, "TN" => {"20 123 456", "+21620123456"},
  "DZ" => {"0551 23 45 67", "+213551234567"}, "MA" => {"0650-123456", "+212650123456"},
  "MR" => {"22 12 34 56", "+22222123456"}, "SO" => {"7 1123456", "+25271123456"},
  "DJ" => {"77 83 10 01", "+25377831001"}, "KM" => {"321 23 45", "+2693212345"},
}

describe "ArabicText.phone" do
  it "knows 22 countries" do
    ArabicText::COUNTRIES.sort.should eq(MOBILES.keys.sort!)
  end

  MOBILES.each do |country, (home, e164)|
    it "reads a mobile number of #{country}" do
      expected = ArabicText::PhoneNumber.new(e164, country, true)
      ArabicText.phone(home, country).should eq(expected)
      ArabicText.phone(ArabicText.arabic_digits(home), country.downcase).should eq(expected)
      ArabicText.phone(e164.lchop, country).should eq(expected)
      ArabicText.phone(e164).should eq(expected)
      ArabicText.phone("00#{e164.lchop}").should eq(expected)
    end
  end

  it "understands the 0 dialled at home" do
    ArabicText.phone("1001234567", "EG").to_s.should eq("+201001234567")
    ArabicText.phone("+20 (0) 100 123 4567").to_s.should eq("+201001234567")
  end

  it "says mobile only where the plan is certain" do
    ArabicText.phone("0100 123 4567", "EG").try(&.mobile).should be_true
    ArabicText.phone("02 2391 2345", "EG").try(&.mobile).should be_false
    # In Tunisia 31 1xx xxx stands in the plan of landlines and in the one of mobiles
    either = ArabicText.phone("31 100 000", "TN").not_nil!
    either.mobile.should be_nil
    either.mobile?.should be_false
  end

  it "gives nil for what is not a number" do
    ["0100 123 456", "0100 123 45678", "0190 123 4567", "call me", "", "12", "0100x1234567", "+44 7400 123456"].each do |written|
      ArabicText.phone(written, "EG").should be_nil
    end
    ArabicText.phone("0100 123 4567").should be_nil
    ArabicText.phone("0100 123 4567", "FR").should be_nil
  end

  it "gives nil for two numbers in one field" do
    ArabicText.phone("0100 123 4567 / 0111 222 3333", "EG").should be_nil
    ArabicText.phone("0100 123 4567\n0111 222 3333", "EG").should be_nil
    ArabicText.phone("tel:0100-123-4567\n", "EG").to_s.should eq("+201001234567")
  end

  it "needs no country for a number with its own code" do
    ArabicText.phone("+966501234567", "EG").try(&.country).should eq("SA")
    ArabicText.phone("00966501234567", "FR").try(&.country).should eq("SA")
  end

  it "answers the shared cases" do
    cases = shared_cases.select { |line| line[0] == "phone" }
    cases.size.should eq(1300)
    cases.each do |(_, written, country, expected)|
      number = ArabicText.phone(written, country)
      kind = number && (number.mobile.nil? ? "either" : number.mobile? ? "mobile" : "other")
      (number ? "#{number.country} #{number} #{kind}" : "").should eq(expected)
    end
  end
end
