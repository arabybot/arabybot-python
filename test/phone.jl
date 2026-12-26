understood(written, country=nothing) = tryparse(ArabPhone, written; country)

@testset "a mobile of each country" begin
    # As it is written there, and in the international form
    mobiles = Dict(
        "EG" => ("0100 123 4567", "+201001234567"), "SA" => ("050 123 4567", "+966501234567"),
        "AE" => ("050 123 4567", "+971501234567"), "KW" => ("5001 2345", "+96550012345"),
        "QA" => ("3312 3456", "+97433123456"), "BH" => ("3600 1234", "+97336001234"),
        "OM" => ("9212 3456", "+96892123456"), "JO" => ("079 012 3456", "+962790123456"),
        "LB" => ("71 123 456", "+96171123456"), "SY" => ("0944 567 890", "+963944567890"),
        "IQ" => ("0791 234 5678", "+9647912345678"), "PS" => ("0599 123 456", "+970599123456"),
        "YE" => ("0712 345 678", "+967712345678"), "SD" => ("091 123 1234", "+249911231234"),
        "LY" => ("091 234 5678", "+218912345678"), "TN" => ("20 123 456", "+21620123456"),
        "DZ" => ("0551 23 45 67", "+213551234567"), "MA" => ("0650-123456", "+212650123456"),
        "MR" => ("22 12 34 56", "+22222123456"), "SO" => ("7 1123456", "+25271123456"),
        "DJ" => ("77 83 10 01", "+25377831001"), "KM" => ("321 23 45", "+2693212345"))
    @test sort(collect(keys(mobiles))) == ArabicText.COUNTRIES
    for (country, (home, e164)) in mobiles
        expected = ArabPhone(e164, country, true)
        @test understood(home, country) === expected
        @test understood(arabic_digits(home), Symbol(lowercase(country))) === expected
        @test understood(e164[2:end], country) === expected
        @test understood(e164) === expected
        @test understood("00" * e164[2:end]) === expected
    end
end

@testset "the 0 dialled at home" begin
    @test understood("1001234567", "EG").e164 == "+201001234567"
    @test understood("+20 (0) 100 123 4567").e164 == "+201001234567"
end

@testset "mobile or not" begin
    @test ismobile(understood("0100 123 4567", "EG"))
    @test understood("02 2391 2345", "EG") === ArabPhone("+20223912345", "EG", false)
    # In Tunisia 31 1xx xxx stands in the plan of landlines and in the one of mobiles
    either = understood("31 100 000", "TN")
    @test either.mobile === missing
    @test !ismobile(either)
end

@testset "not a number" begin
    for written in ("0100 123 456", "0100 123 45678", "0190 123 4567", "call me", "", "12", "0100x1234567", "+44 7400 123456")
        @test understood(written, "EG") === nothing
        @test_throws ArgumentError parse(ArabPhone, written; country="EG")
    end
    @test understood("0100 123 4567") === nothing
    @test understood("0100 123 4567", "FR") === nothing
end

@testset "two numbers in one field" begin
    @test understood("0100 123 4567 / 0111 222 3333", "EG") === nothing
    @test understood("0100 123 4567\n0111 222 3333", "EG") === nothing
    @test string(understood("tel:0100-123-4567\n", "EG")) == "+201001234567"
end

@testset "the country" begin
    # A number with its own code needs no country, and a wrong one does no harm
    @test understood("+966501234567", "EG").country == "SA"
    @test understood("00966501234567", "FR").country == "SA"
end

@testset "the shared cases" begin
    cases = filter(case -> case[1] == "phone", CASES)
    @test length(cases) == 1300
    for (_, written, country, expected) in cases
        phone = understood(written, country)
        kind(mobile) = mobile === missing ? "either" : mobile ? "mobile" : "other"
        @test (phone === nothing ? "" : "$(phone.country) $phone $(kind(phone.mobile))") == expected
    end
end
