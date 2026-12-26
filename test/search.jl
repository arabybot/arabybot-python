@testset "spellings of one word" begin
    for words in (
        ["أحمد", "احمد", "إحمد", "أَحْمَد", "أحـــمد", "ﺃﺣﻤﺪ"],
        ["مدرسة", "مدرسه", "مَدْرَسَةٌ"],
        ["على", "علي", "علی", "عَلَى"],
        ["مسؤول", "مسوول", "مَسْؤُول"],
        ["شاطئ", "شاطي", "شاطى"],
        ["كريم", "کریم", "كَرِيم"],
        ["هدى", "ہدی", "هُدى"],
        ["الرحمن", "ٱلرَّحْمَٰنِ"],
        ["2026", "٢٠٢٦", "۲۰۲۶", "２０２６"],
    )
        @test allequal(normalize_arabic.(words))
    end
    @test normalize_arabic("علم") != normalize_arabic("عالم")
    @test normalize_arabic("سماء") != normalize_arabic("سما")
end

@testset "spaces and Latin letters" begin
    @test normalize_arabic("\u00A0iPhone  ١٥\n\u200Fجديد ") == "iPhone 15 جديد"
    @test normalize_arabic(" \u064E ") == ""
    @test normalize_arabic("") == ""
end

@testset "teh marbuta can stay" begin
    @test normalize_arabic("مَدْرَسَة"; teh_marbuta=false) == "مدرسة"
    @test !occursin(ArabicWord("مدرسه"; teh_marbuta=false), "مدرسة")
    @test findfirst(ArabicWord("مدرسة"; teh_marbuta=false), "مدرسة") == 1:9
end

@testset "the place in the original" begin
    stands(text, word) = text[findfirst(ArabicWord(word), text)]
    @test stands("وصل طلب أحْمَد أمس", "احمد") == "أحْمَد"
    @test stands("قال مُحَمَّـد  أَحْمَدُ لي", "محمد احمد") == "مُحَمَّـد  أَحْمَدُ"
    @test stands("عام ٢٠٢٦", "2026") == "٢٠٢٦"
    @test stands(SubString("في عام ٢٠٢٦", 6), "2026") == "٢٠٢٦"

    text = "مدرسة ومدرسه و مَدْرَسَةُ"
    @test [text[range] for range in findall(arabic"مدرسة", text)] == ["مدرسة", "مدرسه", "مَدْرَسَةُ"]
    # One character for the whole word, and a letter that stands in it twice
    @test findall(arabic"الله", "ﷲ") == [1:1]
    @test findall(arabic"ل", "ﷲ") == [1:1]
end

@testset "nothing to find" begin
    for (word, text) in (("احمد", "وصل الطلب"), ("", "وصل الطلب"), ("\u064E", "وصل الطلب"), ("احمد", ""))
        @test findfirst(ArabicWord(word), text) === nothing
        @test isempty(findall(ArabicWord(word), text))
        @test !occursin(ArabicWord(word), text)
    end
end

@testset "digits" begin
    @test ascii_digits("١٬٢٥٠٫٧٥") == "1,250.75"
    @test arabic_digits("2026/1/5") == "٢٠٢٦/١/٥"
    @test persian_digits("2026") == "۲۰۲۶"
end

@testset "broken text does no harm" begin
    broken = String(UInt8[0xD8, 0xA3, 0xD8, 0xAD, 0xFF, 0xD9])
    @test findfirst(arabic"اح", broken) == 1:3
    @test normalize_arabic(broken) isa String
end

@testset "the shared cases" begin
    calls = Dict(
        "normalize" => normalize_arabic, "strip" => strip_marks, "ascii" => ascii_digits, "arabic" => arabic_digits)
    cases = filter(case -> haskey(calls, case[1]), CASES)
    @test length(cases) == 800
    for (what, written, _, expected) in cases
        @test calls[what](written) == expected
        what == "normalize" || continue
        # Every word of the normalized text is found in the original, and what stands there is that word
        for word in split(expected)
            ranges = findall(ArabicWord(word), written)
            @test !isempty(ranges) && occursin(word, normalize_arabic(written[first(ranges)]))
            @test all(first(ranges[i+1]) > last(ranges[i]) for i in 1:length(ranges)-1)
        end
    end
end
