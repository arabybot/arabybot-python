assert_checkequal(arab_phone("٠١٠٠ ١٢٣ ٤٥٦٧", "EG"), "+201001234567");
assert_checkequal(arabic_normalize("أحْمَد  على"), "احمد علي");
disp("installed package works"); disp(size(arab_countries()));
