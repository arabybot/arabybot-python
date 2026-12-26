// <-- CLI SHELL MODE -->
// <-- NO CHECK REF -->

[found, place] = arabic_find("وصل طلب أحْمَد أمس", "احمد");
assert_checkequal(found, "أحْمَد");
assert_checkequal(place, 9);
assert_checkequal(arabic_find("قال مُحَمَّـد  أَحْمَدُ لي", "محمد احمد"), "مُحَمَّـد  أَحْمَدُ");
assert_checkequal(arabic_find("عام ٢٠٢٦", "2026"), "٢٠٢٦");

[found, place] = arabic_find("مدرسة ومدرسه و مَدْرَسَةُ", "مدرسة");
assert_checkequal(found, ["مدرسة"; "مدرسه"; "مَدْرَسَةُ"]);
assert_checkequal(place, [1; 8; 16]);
assert_checkequal(arabic_find("ههههه", "هه"), ["هه"; "هه"]);

// One character for the whole word, and a letter that stands in it twice
[found, place] = arabic_find("ﷲ", "الله");
assert_checkequal(list(found, place), list("ﷲ", 1));
assert_checkequal(arabic_find("ﷲ", "ل"), "ﷲ");

assert_checkequal(arabic_find("وصل الطلب", "احمد"), []);
assert_checkequal(arabic_find("وصل الطلب", ""), []);
assert_checkequal(arabic_find("", "احمد"), []);
assert_checkequal(arabic_find("مدرسة", "مدرسه", %T), []);

assert_checkequal(arabic_contains(["المَدْرَسَةُ", "بيت"; "", "مدرسه"], "مدرسة"), [%T %F; %F %T]);
assert_checkequal(arabic_contains(["ا"; ""], " "), [%F; %F]);
assert_checkequal(arabic_contains("مدرسة", "مدرسه", %T), %F);
assert_checkequal(arabic_contains([], "ا"), []);
