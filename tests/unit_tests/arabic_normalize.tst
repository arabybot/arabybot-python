// <-- CLI SHELL MODE -->
// <-- NO CHECK REF -->

same = list(["أحمد" "احمد" "إحمد" "أَحْمَد" "أحـــمد" "ﺃﺣﻤﺪ"], ["مدرسة" "مدرسه" "مَدْرَسَةٌ"], ["على" "علي" "علی" "عَلَى"], ..
    ["مسؤول" "مسوول" "مَسْؤُول"], ["شاطئ" "شاطي" "شاطى"], ["كريم" "کریم" "كَرِيم"], ["هدى" "ہدی" "هُدى"], ..
    ["الرحمن" "ٱلرَّحْمَٰنِ"], ["2026" "٢٠٢٦" "۲۰۲۶" "２０２６"]);
for words = same
    assert_checkequal(size(unique(arabic_normalize(words)), "*"), 1);
end

assert_checkequal(arabic_normalize("مُحَمَّـد  أَحْمَد"), "محمد احمد");
assert_checkequal(arabic_normalize("مَدْرَسَة", %T), "مدرسة");
assert_checktrue(arabic_normalize("علم") <> arabic_normalize("عالم"));
assert_checkequal(arabic_normalize(ascii([194 160]) + "iPhone  ١٥" + ascii(10) + ascii([226 128 143]) + "جديد "), "iPhone 15 جديد");
assert_checkequal(arabic_normalize("محمد 😀 ٣"), "محمد 😀 3");
assert_checkequal(arabic_normalize("ﷺ"), "صلي الله عليه وسلم");

// A matrix keeps its shape, and empty texts their places
assert_checkequal(arabic_normalize(["أ" "" "ب "; "" " ج" ""]), ["ا" "" "ب"; "" "ج" ""]);
assert_checkequal(arabic_normalize([""; ""]), [""; ""]);
assert_checkequal(arabic_normalize(["أ" + ascii(30) + "ب", "ة"]), ["ا" + ascii(30) + "ب", "ه"]);
assert_checkequal(arabic_normalize(""), "");
assert_checkequal(arabic_normalize([]), []);
assert_checktrue(execstr("arabic_normalize(3)", "errcatch") <> 0);
