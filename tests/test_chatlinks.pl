:- module(test_chatlinks, []).
:- use_module(library(plunit)).
:- use_module(library(lists)).
:- use_module(library(chatlinks)).
:- use_module(library(chatlinks/numbers)).

:- begin_tests(numbers).

test(home, all(C-N == [eg-'201001234567'])) :- phone_number("0100 123 4567", C, N).
test(more_than_one, all(C == [sa, ae, sy])) :- phone_number('050 123 4567', C, _).
test(asked_for, all(N == ['971501234567'])) :- phone_number('0501234567', ae, N).
test(arabic_digits, all(C-N == [eg-'201001234567'])) :- phone_number('٠١٠٠١٢٣٤٥٦٧', C, N).
test(persian_digits, all(C-N == [eg-'201001234567'])) :- phone_number('۰۱۰۰۱۲۳۴۵۶۷', C, N).
test(plus, all(C-N == [sa-'966501234567'])) :- phone_number('+966 50 123 4567', C, N).
test(two_zeros, all(C-N == [sa-'966501234567'])) :- phone_number('00966501234567', C, N).
test(zero_after_code, all(C-N == [sa-'966501234567'])) :- phone_number('+966 (0) 50 123 4567', C, N).
test(land_line, all(C-N == [eg-'20223456789'])) :- phone_number('+20 2 23456789', C, N).
test(other_country, all(N == ['12025550123'])) :- phone_number('+1 (202) 555-0123', _, N).
test(other_country_unknown, [true(var(C)), nondet]) :- phone_number('+44 20 7946 0958', C, _).
test(wrong_country, fail) :- phone_number('+20 100 123 4567', sa, _).
test(too_short, fail) :- phone_number('+20 100 123', _, _).
test(short_at_home, all(C == [tn, mr])) :- phone_number('20 100 123', C, _).
test(no_digits, fail) :- phone_number('call me', _, _).
test(empty, fail) :- phone_number('', _, _).
test(countries, true(N == 22)) :- findall(C, chatlinks_numbers:arab_country(C, _, _, _, _), Cs), length(Cs, N).

:- end_tests(numbers).

:- begin_tests(links).

test(write, true(L == 'https://wa.me/201001234567')) :- whatsapp_link('+20 100 123 4567', '', L).
test(write_message, true(L == 'https://wa.me/201001234567?text=Hello%20there%20%26%20you')) :- whatsapp_link('201001234567', 'Hello there & you', L).
test(write_arabic, true(L == 'https://wa.me/201001234567?text=%D9%85%D8%B1%D8%AD%D8%A8%D8%A7')) :- whatsapp_link('201001234567', 'مرحبا', L).
test(write_home_number, fail) :- whatsapp_link('01001234567', '', _).
test(read, true(N-M == '201001234567'-'مرحبا بك')) :- whatsapp_link(N, M, 'https://wa.me/201001234567?text=%D9%85%D8%B1%D8%AD%D8%A8%D8%A7+%D8%A8%D9%83').
test(read_api, true(N-M == '201001234567'-hi)) :- whatsapp_link(N, M, 'https://api.whatsapp.com/send?text=hi&phone=201001234567').
test(read_html, true(N-M == '201001234567'-hi)) :- whatsapp_link(N, M, "https://api.whatsapp.com/send/?phone=201001234567&amp;text=hi").
test(read_app, true(N == '201001234567')) :- whatsapp_link(N, _, 'whatsapp://send?phone=201001234567').
test(read_group, fail) :- whatsapp_link(_, _, 'https://chat.whatsapp.com/AbCdEf').
test(read_other, fail) :- whatsapp_link(_, _, 'https://example.com/201001234567').
test(emoji, true(M2 == M)) :- M = 'سعر الشحنة 🚚 كام؟ 100%', whatsapp_link('201001234567', M, L), whatsapp_link(_, M2, L).
test(newline, true(M2 == M)) :- M = 'one\ntwo', whatsapp_link('201001234567', M, L), whatsapp_link(_, M2, L).
test(telegram, true(L == 'https://t.me/some_name')) :- chat_link(telegram, '@some_name', L).
test(telegram_read, true(S-C == telegram-some_name)) :- chat_link(S, C, 'https://t.me/some_name').
test(signal, true(L == 'https://signal.me/#p/+201001234567')) :- chat_link(signal, '+20 100 123 4567', L).
test(call, true(L == 'tel:+201001234567')) :- chat_link(call, '+20 100 123 4567', L).
test(call_read, true(S-C == call-'201001234567')) :- chat_link(S, C, 'tel:+201001234567').
test(whatsapp_read, true(S-C == whatsapp-'201001234567')) :- chat_link(S, C, 'https://wa.me/201001234567?text=hi').
test(bad_name, fail) :- chat_link(telegram, 'some name', _).

:- end_tests(links).

:- begin_tests(faults).

good('https://wa.me/201001234567').
good('https://wa.me/201001234567/').
good('http://wa.me/201001234567?text=hi').
good('HTTPS://WA.ME/201001234567').
good('wa.me/201001234567').
good('https://api.whatsapp.com/send?phone=201001234567').
good('https://api.whatsapp.com/send/?phone=201001234567&text=hi&type=phone_number&app_absent=0').
good('https://wa.me/?text=share%20this').
good('https://wa.me/12025550123').
good('https://wa.me/+201001234567').

bad('https://wa.me/', no_number).
bad('https://wa.me/{phone}', no_number).
bad('https://api.whatsapp.com/send?phone=', no_number).
bad('https://wa.me/01001234567', no_country_code([eg])).
bad('https://wa.me/0501234567', no_country_code([sa, ae, sy])).
bad('https://wa.me/2010012', no_such_number).
bad('https://wa.me/20100123', no_country_code([tn, mr])).
bad('https://api.whatsapp.com/send?phone=20-100-123-4567', marks).
bad('https://api.whatsapp.com/send?phone=20%20100%20123%204567', marks).
bad('https://api.whatsapp.com/send?phone=+201001234567', plus).
bad('https://www.wa.me/201001234567', address).
bad('https://api.whatsapp.com/201001234567', address).
bad('https://whatsapp.com/send?phone=201001234567', address).
bad('https://wa.me/9660501234567', zero).
bad('https://web.whatsapp.com/send?phone=201001234567', computer_only).
bad('whatsapp://send?phone=201001234567', app_only).

test(good, [forall(good(L)), fail]) :- link_fault(L, _).
test(bad, [forall(bad(L, F)), all(G == [F])]) :- link_fault(L, G).
test(not_a_number_link, [forall(member(L, ['https://wa.me/message/ABCDEF1', 'https://wa.me/qr/ABC123', 'https://wa.me/c/201001234567', 'https://chat.whatsapp.com/AbC', 'https://example.com/', ''])), fail]) :- link_fault(L, _).

test(repair, all(L == ['https://wa.me/201001234567?text=hi'])) :- repaired_link('https://api.whatsapp.com/send?phone=0100-123-4567&text=hi', _, L).
test(repair_two, all(C-L == [sa-'https://wa.me/966501234567', ae-'https://wa.me/971501234567', sy-'https://wa.me/963501234567'])) :- repaired_link('https://wa.me/0501234567', C, L).
test(repair_zero, all(L == ['https://wa.me/966501234567'])) :- repaired_link('https://wa.me/9660501234567', _, L).
test(repair_good, all(L == ['https://wa.me/201001234567'])) :- repaired_link('https://api.whatsapp.com/send?phone=201001234567', _, L).

:- end_tests(faults).
