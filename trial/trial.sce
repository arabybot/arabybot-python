exec("tests/shared_cases.sce", -1);
exec("demos/customers.dem.sce", -1);
names = ["أحمد علي"; "احمد على"; "أحْمَد  علي"; "منى حسن"];
names = repmat(names, 5000, 1);
tic(); n = arabic_normalize(names); mprintf("normalize 20000 names: %.2f s\n", toc());
tic(); c = arabic_contains(names, "احمد"); mprintf("contains 20000 names: %.2f s\n", toc());
phones = repmat(["0100 123 4567"; "٠١٠٠١٢٣٤٥٦٧"; "+20 100 123 4567"; "050 123 4567"], 500, 1);
tic(); p = arab_phone(phones, "EG"); mprintf("2000 phones: %.2f s\n", toc());
disp(unique(p));
