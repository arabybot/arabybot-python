require "./spec_helper"

private def stands(text, word)
  ArabicText.find(text, word).try { |place| text[place] }
end

describe ArabicText do
  describe ".normalize" do
    [
      %w[أحمد احمد إحمد أَحْمَد أحـــمد ﺃﺣﻤﺪ],
      %w[مدرسة مدرسه مَدْرَسَةٌ],
      %w[على علي علی عَلَى],
      %w[مسؤول مسوول مَسْؤُول],
      %w[شاطئ شاطي شاطى],
      %w[كريم کریم كَرِيم],
      %w[هدى ہدی هُدى],
      %w[الرحمن ٱلرَّحْمَٰنِ],
      %w[2026 ٢٠٢٦ ۲۰۲۶ ２０２６],
    ].each do |words|
      it "gives one spelling to #{words.first} in #{words.size} spellings" do
        words.map { |word| ArabicText.normalize(word) }.uniq!.size.should eq(1)
      end
    end

    it "keeps other words apart" do
      ArabicText.normalize("علم").should_not eq(ArabicText.normalize("عالم"))
      ArabicText.normalize("سماء").should_not eq(ArabicText.normalize("سما"))
    end

    it "keeps the teh marbuta when asked" do
      ArabicText.normalize("مَدْرَسَة", teh_marbuta: false).should eq("مدرسة")
      ArabicText.includes?("مدرسة", "مدرسه", teh_marbuta: false).should be_false
      ArabicText.find("مدرسة", "مدرسة", teh_marbuta: false).should eq(0..4)
    end

    it "makes several spaces one and leaves Latin letters" do
      ArabicText.normalize("\u{00A0}iPhone  ١٥\n\u{200F}جديد ").should eq("iPhone 15 جديد")
      ArabicText.normalize(" \u{064E} ").should eq("")
    end
  end

  describe ".find" do
    it "gives the place in the original" do
      ArabicText.find("وصل طلب أحْمَد أمس", "احمد").should eq(8..13)
      stands("وصل طلب أحْمَد أمس", "احمد").should eq("أحْمَد")
      stands("قال مُحَمَّـد  أَحْمَدُ لي", "محمد احمد").should eq("مُحَمَّـد  أَحْمَدُ")
      stands("عام ٢٠٢٦", "2026").should eq("٢٠٢٦")
    end

    it "gives nil when there is nothing to find" do
      ArabicText.find("وصل الطلب", "احمد").should be_nil
      ArabicText.find("وصل الطلب", "").should be_nil
      ArabicText.find("وصل الطلب", "\u{064E}").should be_nil
      ArabicText.find("", "احمد").should be_nil
      ArabicText.includes?("وصل الطلب", " ").should be_false
    end
  end

  describe ".find_all" do
    it "gives every place" do
      text = "مدرسة ومدرسه و مَدْرَسَةُ"
      ArabicText.find_all(text, "مدرسة").map { |place| text[place] }.should eq(["مدرسة", "مدرسه", "مَدْرَسَةُ"])
    end

    it "gives one place for one sign that holds several letters" do
      ArabicText.find_all("ﷲ", "الله").should eq([0..0])
      ArabicText.find_all("ﷲ", "ل").should eq([0..0])
    end
  end

  it "rewrites digits" do
    ArabicText.ascii_digits("١٬٢٥٠٫٧٥").should eq("1,250.75")
    ArabicText.arabic_digits("2026/1/5").should eq("٢٠٢٦/١/٥")
    ArabicText.persian_digits("2026").should eq("۲۰۲۶")
  end

  it "answers the shared cases" do
    count = 0
    shared_cases.each do |(what, written, _, expected)|
      answer = case what
               when "normalize" then ArabicText.normalize(written)
               when "strip"     then ArabicText.strip_marks(written)
               when "ascii"     then ArabicText.ascii_digits(written)
               when "arabic"    then ArabicText.arabic_digits(written)
               else                  next
               end
      answer.should eq(expected)
      count += 1
      next unless what == "normalize"
      # Every word of the normalized text is found in the original, and what stands there is that word
      expected.split.each do |word|
        ArabicText.normalize(stands(written, word).to_s).should contain(word)
        ArabicText.find_all(written, word).each_cons_pair { |one, two| one.end.should be < two.begin }
      end
    end
    count.should eq(800)
  end
end
