// <-- CLI SHELL MODE -->
// <-- NO CHECK REF -->

// One mobile number of each country as it is written there, and in the international form
mobiles = [
    "EG", "0100 123 4567", "+201001234567";  "SA", "050 123 4567", "+966501234567"
    "AE", "050 123 4567", "+971501234567";   "KW", "5001 2345", "+96550012345"
    "QA", "3312 3456", "+97433123456";       "BH", "3600 1234", "+97336001234"
    "OM", "9212 3456", "+96892123456";       "JO", "079 012 3456", "+962790123456"
    "LB", "71 123 456", "+96171123456";      "SY", "0944 567 890", "+963944567890"
    "IQ", "0791 234 5678", "+9647912345678"; "PS", "0599 123 456", "+970599123456"
    "YE", "0712 345 678", "+967712345678";   "SD", "091 123 1234", "+249911231234"
    "LY", "091 234 5678", "+218912345678";   "TN", "20 123 456", "+21620123456"
    "DZ", "0551 23 45 67", "+213551234567";  "MA", "0650-123456", "+212650123456"
    "MR", "22 12 34 56", "+22222123456";     "SO", "7 1123456", "+25271123456"
    "DJ", "77 83 10 01", "+25377831001";     "KM", "321 23 45", "+2693212345"];
assert_checkequal(gsort(mobiles(:, 1), "g", "i"), gsort(arab_countries()(:, 1), "g", "i"));
[iso, written, e164] = (mobiles(:, 1), mobiles(:, 2), mobiles(:, 3));
[got, country, kind] = arab_phone(written, iso);
assert_checkequal(got, e164);
assert_checkequal(country, iso);
sure = iso <> "TN" & iso <> "BH";
assert_checkequal(unique(kind(sure)), "mobile");
assert_checkequal(arab_phone(arabic_digits(written, "arabic"), convstr(iso, "l")), e164);
assert_checkequal(arab_phone(e164), e164);
assert_checkequal(arab_phone("00" + part(e164, 2:20)), e164);
assert_checkequal(arab_phone(part(e164, 2:20), iso), e164);

assert_checkequal(arab_phone("1001234567", "EG"), "+201001234567");
assert_checkequal(arab_phone("+20 (0) 100 123 4567"), "+201001234567");
[got, country, kind] = arab_phone(["02 2391 2345", "tel:0100-123-4567", "+966501234567"], "EG");
assert_checkequal(got, ["+20223912345", "+201001234567", "+966501234567"]);
assert_checkequal(country, ["EG", "EG", "SA"]);
assert_checkequal(kind, ["other", "mobile", "mobile"]);

nothing = ["0100 123 456"; "0100 123 4567 / 0111 222 3333"; "0100 123 4567" + ascii(10) + "0111 222 3333"; ..
    "call later"; ""; "+"; "١٢٫٥"; "😀 0100 123 4567"];
assert_checkequal(arab_phone(nothing, "EG"), emptystr(nothing));
assert_checkequal(arab_phone("0100 123 4567"), "");
assert_checkequal(arab_phone("0100 123 4567", "FR"), "");
assert_checkequal(arab_phone([]), []);
assert_checktrue(execstr("arab_phone([""1"" ""2""], [""EG"" ""EG"" ""EG""])", "errcatch") <> 0);
