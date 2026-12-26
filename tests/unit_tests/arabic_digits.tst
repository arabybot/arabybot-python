// <-- CLI SHELL MODE -->
// <-- NO CHECK REF -->

assert_checkequal(arabic_digits("١٬٢٥٠٫٧٥"), "1,250.75");
assert_checkequal(strtod(arabic_digits(["٣٫٥"; "۱۲"; "7"])), [3.5; 12; 7]);
assert_checkequal(arabic_digits("2026/1/5", "arabic"), "٢٠٢٦/١/٥");
assert_checkequal(arabic_digits("2026", "persian"), "۲۰۲۶");
assert_checkequal(arabic_digits(["" "a"]), ["" "a"]);
assert_checktrue(execstr("arabic_digits(""1"", ""roman"")", "errcatch") <> 0);

assert_checkequal(arabic_strip_marks("الـعَـرَبِيَّة"), "العربية");
assert_checkequal(arabic_strip_marks(["أَ"; ""]), ["أ"; ""]);
