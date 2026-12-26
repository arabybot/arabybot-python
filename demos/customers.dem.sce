// Six rows of a list. How many customers are they, and which numbers can receive a message?
function demo_customers()
    names = ["أحمد علي"; "احمد على"; "أحْمَد  علي"; "منى حسن"; "مني حسن"; "John Smith"];
    phones = ["0100 123 4567"; "٠١٠٠١٢٣٤٥٦٧"; "+20 100 123 4567"; "050 123 4567"; "00966501234567"; "call later"];
    homes = ["EG"; "EG"; "EG"; "SA"; "SA"; "EG"];

    [e164, country, kind] = arab_phone(phones, homes);
    disp(["Name", "Phone", "International", "Country", "Kind"; names, phones, e164, country, kind]);

    customers = unique(arabic_normalize(names) + " " + e164);
    mprintf("\n%d rows, %d customers\n", size(names, 1), size(customers, 1));
    mprintf("%d rows with a mobile number\n", sum(kind == "mobile"));
endfunction

demo_customers();
clear demo_customers;
