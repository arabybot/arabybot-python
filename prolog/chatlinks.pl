/*  Links that open a chat, and the telephone numbers in them.

    Author:   ArabyBot
    E-mail:   support@arabybot.com
    WWW:      https://arabybot.com/tools/whatsapp-link-checker?lang=en
    Licence:  MIT
*/

:- module(chatlinks,
          [ chat_link/3,            % ?Service, ?Contact, ?Link
            whatsapp_link/3,        % ?Number, ?Message, ?Link
            phone_number/3,         % +Written, ?Country, -Number
            link_fault/2,           % +Link, -Fault
            repaired_link/3         % +Link, ?Country, -Good
          ]).

:- use_module(library(lists)).
:- use_module(library(apply)).
:- use_module(library(error)).
:- use_module(library(utf8)).
:- use_module(library(dcg/basics), [blanks//0, string//1, eos//0, remainder//1]).
:- use_module(chatlinks/numbers).

/** <module> Links that open a chat, and the telephone numbers in them

A link such as `https://wa.me/201001234567` opens a chat only when the number in it has its country code and is
written the way the service reads it. These predicates write such links, read them back, say what is wrong with one
and offer the number that was meant.

Numbers are atoms of digits that begin with the country code: `'201001234567'`. Countries are ISO 3166 codes in small
letters: `eg`. The numbers of the 22 Arab countries are known by their own rules; those of all other countries by
their length.

```
?- phone_number("0100 123 4567", Country, Number).
Country = eg, Number = '201001234567'.

?- phone_number("0501234567", Country, Number).
Country = sa, Number = '966501234567' ;
Country = ae, Number = '971501234567' ;
Country = sy, Number = '963501234567'.
```
*/

%!  chat_link(+Service, +Contact, -Link) is semidet.
%!  chat_link(-Service, -Contact, +Link) is semidet.
%
%   Link opens a chat with Contact on Service, which is `whatsapp`, `signal`, `sms` or `call`, where Contact is a
%   number, or `telegram`, `messenger` or `instagram`, where it is a name without the @ sign.

chat_link(Service, Contact, Link) :-
    nonvar(Link),
    !,
    atom_string(Written, Link),
    service(Service, Kind, Start),
    atom_concat(Start, Rest0, Written),
    until_mark(Rest0, Rest),
    contact(Kind, Rest, Contact0),
    !,
    Contact = Contact0.
chat_link(Service, Contact, Link) :-
    must_be(nonvar, Service),
    must_be(nonvar, Contact),
    service(Service, Kind, Start),
    contact(Kind, Contact, Clean),
    !,
    atom_concat(Start, Clean, Link).

service(whatsapp,  number, 'https://wa.me/').
service(signal,    number, 'https://signal.me/#p/+').
service(sms,       number, 'sms:+').
service(call,      number, 'tel:+').
service(telegram,  name,   'https://t.me/').
service(messenger, name,   'https://m.me/').
service(instagram, name,   'https://ig.me/m/').

contact(number, Written, Number) :-
    international(Written, _, Number).
contact(name, Written, Name) :-
    text_codes(Written, Codes0),
    (   Codes0 = [0'@|Codes] -> true ; Codes = Codes0 ),
    Codes = [_|_],
    maplist(name_code, Codes),
    atom_codes(Name, Codes).

name_code(C) :- C < 128, code_type(C, alnum), !.
name_code(0'_).
name_code(0'.).
name_code(0'-).

until_mark(Text, Before) :-
    atom_codes(Text, Codes),
    (   append(Codes0, [C|_], Codes), memberchk(C, `?/&#`) -> true ; Codes0 = Codes ),
    atom_codes(Before, Codes0).

%!  whatsapp_link(+Number, +Message, -Link) is semidet.
%!  whatsapp_link(-Number, -Message, +Link) is semidet.
%
%   Link opens a WhatsApp chat with Number, and Message is already written in it. Message is `''` when there is none.
%   A Number to write may have spaces, brackets and a plus sign, but needs its country code. A Link to read may be of
%   any of the forms that are in use, `wa.me`, `api.whatsapp.com`, `web.whatsapp.com` and `whatsapp:`.

whatsapp_link(Number, Message, Link) :-
    nonvar(Link),
    !,
    link_parts(Link, _, _, Written, Codes),
    international(Written, _, Number),
    atom_codes(Message, Codes).
whatsapp_link(Written, Message, Link) :-
    must_be(nonvar, Written),
    must_be(nonvar, Message),
    international(Written, _, Number),
    text_codes(Message, Codes),
    good_link(Number, Codes, Link).

good_link(Number, [], Link) :-
    !,
    atom_concat('https://wa.me/', Number, Link).
good_link(Number, Codes, Link) :-
    phrase(utf8_codes(Codes), Bytes),
    phrase(percent(Bytes), Encoded),
    format(atom(Link), 'https://wa.me/~w?text=~s', [Number, Encoded]).

%!  phone_number(+Written, ?Country, -Number) is nondet.
%
%   Number is the international form of what somebody wrote: with spaces, hyphens or brackets, with Arabic or Persian
%   digits, with `+` or `00` or without a country code. A number without its country code may belong to more than one
%   Arab country, and then each of them is an answer. Country is unbound in the answer for a number outside the Arab
%   countries.

phone_number(Written, Country, Number) :-
    international(Written, Country0, Number0),
    !,
    Country = Country0,
    Number = Number0.
phone_number(Written, Country, Number) :-
    digits(Written, none, Digits),
    \+ append(`00`, _, Digits),
    home(Digits, Country, Number).

% The digits as they are, when they can be a number with its country code
international(Written, Country, Number) :-
    digits(Written, _, Digits0),
    (   append(`00`, Digits, Digits0) -> true ; Digits = Digits0 ),
    known(Digits, Country, _, Clean),
    atom_codes(Number, Clean).

% known(+Digits, -Country, -Kind, -Clean): Kind is mobile, other, any or zero, a zero left after the country code
known(Digits, Country, Kind, Clean) :-
    arab_country(Country0, _, Code, Zero, mobile(Mobile)-other(Other)),
    number_codes(Code, CodeDigits),
    append(CodeDigits, Rest, Digits),
    !,
    Country = Country0,
    (   phrase(like(Mobile), Rest) -> Kind = mobile, Clean = Digits
    ;   phrase(like(Other), Rest)  -> Kind = other,  Clean = Digits
    ;   Rest = [0'0|Short],
        ( Zero == zero ; Zero == none ),
        ( phrase(like(Mobile), Short) ; phrase(like(Other), Short) )
    ->  Kind = zero,
        append(CodeDigits, Short, Clean)
    ).
known([0'1|Rest], _, any, [0'1|Rest]) :-
    !,
    Rest = [A,_,_,B|_],
    A >= 0'2,
    B >= 0'2,
    length(Rest, 10).
known(Digits, _, any, Digits) :-
    between(1, 3, Size),
    length(CodeDigits, Size),
    append(CodeDigits, Rest, Digits),
    CodeDigits \= [0'0|_],
    number_codes(Code, CodeDigits),
    number_length(Code, Lengths),
    !,
    length(Rest, Length),
    memberchk(Length, Lengths).

% A mobile number as it is written inside a country
home(Digits, Country, Number) :-
    arab_country(Country, _, Code, Zero, mobile(Mobile)-_),
    (   Digits = [0'0|Rest] -> Zero == zero ; Rest = Digits ),
    once(phrase(like(Mobile), Rest)),
    number_codes(Code, CodeDigits),
    append(CodeDigits, Rest, All),
    atom_codes(Number, All).

like([]) --> [].
like([P|Ps]) --> one(P), like(Ps).

one(d) --> !, [C], { C >= 0'0, C =< 0'9 }.
one(in(List)) --> !, [C], { D is C-0'0, memberchk(D, List) }.
one(alt(Patterns)) --> !, { member(P, Patterns) }, like(P).
one(rep(Min, Max, P)) --> !, { between(Min, Max, N) }, times(N, P).
one(D) --> [C], { C =:= 0'0+D }.

times(0, _) --> !.
times(N, P) --> one(P), { N1 is N-1 }, times(N1, P).

%!  link_fault(+Link, -Fault) is nondet.
%
%   Fault is a reason why a WhatsApp link opens nothing, or not everywhere. There is none for a good link. As of
%   December 2026:
%
%     - no_number
%       There is no number in it, or something that a program should have replaced, such as `{phone}`.
%     - no_country_code(Countries)
%       The number is written as people write it at home. Countries are the Arab countries whose number it can be.
%     - no_such_number
%       It has too many or too few digits.
%     - marks
%       Spaces, hyphens or brackets are in the number. WhatsApp shows an error page.
%     - plus
%       A plus sign after `phone=`, where it means a space. WhatsApp shows an error page.
%     - address
%       The rest of the address is wrong, such as `www.wa.me` or `api.whatsapp.com/201001234567`.
%     - zero
%       A zero is left after the country code. WhatsApp puts up with it.
%     - computer_only
%       `web.whatsapp.com` opens nothing in most telephones.
%     - app_only
%       `whatsapp:` opens nothing where the app is not installed.
%
%   Fails for a link that is not one of WhatsApp's, and for its links to groups, channels and business codes.

link_fault(Link, Fault) :-
    link_parts(Link, Form, Plus, Written, _),
    digits(Written, _, Digits),
    fault(Form, Written, Plus, Digits, Fault).

fault(address, _, _, _, address).
fault(_, _, _, [], no_number) :- !.
fault(Form, Written, _, _, marks) :-
    page(Form),
    text_codes(Written, Codes),
    (   member(C, Codes), \+ between(0'0, 0'9, C), C =\= 0'+ -> true
    ;   Codes = [_|Rest], memberchk(0'+, Rest)
    ).
fault(Form, _, plus, _, plus) :- page(Form).
fault(_, _, _, Digits0, Fault) :-
    (   append(`00`, Digits, Digits0) -> true ; Digits = Digits0 ),
    (   known(Digits, _, Kind, _)
    ->  Kind == zero, Fault = zero
    ;   findall(C, home(Digits0, C, _), Countries), Countries \== []
    ->  Fault = no_country_code(Countries)
    ;   Digits0 = [0'0|_], Digits == Digits0
    ->  Fault = no_country_code([])
    ;   Fault = no_such_number
    ).
fault(computer, _, _, _, computer_only).
fault(app, _, _, _, app_only).

% Where WhatsApp's own page reads the number
page(path).
page(query).
page(address).

%!  repaired_link(+Link, ?Country, -Good) is nondet.
%
%   Good is the link that was meant by a faulty one, with the same message. For a number without its country code there
%   is one answer for each country it can belong to; give Country to ask for one of them. A good link is its own
%   answer, in its shortest form.

repaired_link(Link, Country, Good) :-
    link_parts(Link, _, _, Written, Message),
    phone_number(Written, Country, Number),
    good_link(Number, Message, Good).

% link_parts(+Link, -Form, -Plus, -Number, -Message): the parts of a WhatsApp link as they are written. Form is path
% (wa.me/…), query (…?phone=…), computer, app or address when the address itself is wrong. Plus is plus when a plus sign
% stands after phone=. Message is a list of codes.

link_parts(Link, Form, Plus, Number, Message) :-
    text_codes(Link, Codes0),
    phrase((blanks, string(Codes1), blanks), Codes0),
    !,
    phrase(address(Host, Path, Query), Codes1),
    !,
    form(Host, Path, Query, Form, Raw),
    !,
    (   Form \== path, Raw = [0'+|_] -> Plus = plus ; sent(Path, Raw) -> Plus = plus ; Plus = none ),
    phrase(meant(Bytes), Raw),
    text_from_bytes(Bytes, NumberCodes),
    atom_codes(Number, NumberCodes),
    (   field(text, Query, Text0)
    ->  phrase(spaced(Text1), Text0),
        phrase(meant(TextBytes), Text1),
        text_from_bytes(TextBytes, Message)
    ;   Message = []
    ).

% wa.me/send?phone=+… and wa.me?phone=+…
sent(Path, [0'+|_]) :- ( Path == [] ; sends(Path) ), !.

form(app, _, Query, app, Number) :- phone(Query, Number).
form('wa.me', Path, Query, path, Number) :- ( Path == [] ; sends(Path) ), !, phone(Query, Number).
form('wa.me', Path, _, address, Number) :- ( append(`phone=`, _, Path) ; append(`send`, _, Path) ), !, from_digit(Path, Number).
form('wa.me', Path, _, path, Path) :- !, \+ elsewhere(Path).
form('api.whatsapp.com', Path, Query, query, Number) :- sends(Path), !, phone(Query, Number).
form('api.whatsapp.com', [], [], query, []) :- !.
form('api.whatsapp.com', [], Query, address, Number) :- !, from_digit(Query, Number).
form('api.whatsapp.com', Path, _, address, Number) :- \+ append(`message/`, _, Path), from_digit(Path, Number).
form('web.whatsapp.com', Path, Query, computer, Number) :- sends(Path), phone(Query, Number).
form('whatsapp.com', Path, Query, address, Number) :- sends(Path), phone(Query, Number).
form('www.whatsapp.com', Path, Query, address, Number) :- sends(Path), phone(Query, Number).
form('www.wa.me', Path, _, address, Path).

from_digit(Codes, From) :-
    append(_, [C|Rest], Codes),
    ( digit(C, _) ; C =:= 0'+ ),
    !,
    From = [C|Rest].
from_digit(_, []).

sends(Path) :- atom_codes(A0, Path), downcase_atom(A0, send).

% wa.me/message/…, /qr/… and the like stand for a business and hold no number
elsewhere(Path) :-
    atom_codes(A, Path),
    member(Start, ['message/', 'qr/', 'c/', 'p/', 'catalog/', 'product/', 'channel/', 'u/']),
    atom_concat(Start, _, A),
    !.
elsewhere([C|_]) :- code_type(C, alpha), C < 128.

% What follows phone=. An address with a message only is meant for sharing and has no number to be wrong
phone(Query, Number) :- field(phone, Query, Number), Number \== [], !.
phone(Query, []) :- \+ field(text, Query, _).

field(Name, Query, Value) :-
    atom_codes(Name, NameCodes),
    split(Query, Fields),
    member(Field, Fields),
    append(NameCodes, [0'=|Value], Field),
    !.

split(Codes, [Field|Fields]) :-
    append(Field, [C|Rest], Codes),
    memberchk(C, `&?`),
    !,
    (   append(`amp;`, Rest1, Rest) -> true ; Rest1 = Rest ),
    split(Rest1, Fields).
split(Codes, [Codes]).

address(app, [], Query) -->
    letters(`whatsapp://send`), optional_slash, ( "?" -> remainder(Query) ; { Query = [] } ).
address(Host, Path, Query) -->
    ( letters(`https:`) -> [] ; letters(`http:`) -> [] ; [] ),
    ( "//" -> [] ; [] ),
    host(HostCodes),
    { atom_codes(Host0, HostCodes), downcase_atom(Host0, Host), whatsapp(Host) },
    rest(Path, Query).

whatsapp('wa.me').
whatsapp('www.wa.me').
whatsapp('api.whatsapp.com').
whatsapp('web.whatsapp.com').
whatsapp('www.whatsapp.com').
whatsapp('whatsapp.com').

letters([]) --> [].
letters([L|Ls]) --> [C], { C =:= L -> true ; between(0'A, 0'Z, C), L =:= C+32 }, letters(Ls).

optional_slash --> "/", !.
optional_slash --> [].

host([C|Cs]) --> [C], { C < 128, ( code_type(C, alnum) ; memberchk(C, `.-`) ) }, !, host(Cs).
host([]) --> [].

rest(Path, Query) --> "/", !, slashes, path(Path0), { without_last_slash(Path0, Path) }, query(Query).
rest([], Query) --> query(Query).

slashes --> "/", !, slashes.
slashes --> [].

path([C|Cs]) --> [C], { \+ memberchk(C, `?#`) }, !, path(Cs).
path([]) --> [].

without_last_slash(Path0, Path) :- append(Path, `/`, Path0), !.
without_last_slash(Path, Path).

query(Query) --> "?", !, until_hash(Query), remainder(_).
query([]) --> remainder(_).

until_hash([C|Cs]) --> [C], { C =\= 0'# }, !, until_hash(Cs).
until_hash([]) --> [].

% + in a query is a space
spaced([]) --> eos, !.
spaced([0' |Cs]) --> "+", !, spaced(Cs).
spaced([C|Cs]) --> [C], spaced(Cs).

% %D9%85 -> bytes; what is not encoded goes through as its own UTF-8
meant([]) --> eos, !.
meant([B|Bs]) --> "%", [H, L], { code_type(H, xdigit(X)), code_type(L, xdigit(Y)), B is X*16+Y }, !, meant(Bs).
meant(Bytes) --> [C], { phrase(utf8_codes([C]), Own), append(Own, Bs, Bytes) }, meant(Bs).

text_from_bytes(Bytes, Codes) :-
    (   catch(phrase(utf8_codes(Codes0), Bytes), _, fail) -> Codes = Codes0 ; Codes = Bytes ).

percent([]) --> [].
percent([B|Bs]) --> { plain(B) }, !, [B], percent(Bs).
percent([B|Bs]) --> { H is B>>4, L is B/\15, hex(H, HC), hex(L, LC) }, [0'%, HC, LC], percent(Bs).

plain(B) :- B < 128, ( code_type(B, alnum) ; memberchk(B, `-_.~!*'()`) ), !.

hex(D, C) :- D < 10, !, C is 0'0+D.
hex(D, C) :- C is 0'A+D-10.

% digits(+Written, -Plus, -Digits): the digits alone, all alphabets as 0..9; Plus is plus when a + comes first
digits(Written, Plus, Digits) :-
    text_codes(Written, Codes),
    (   phrase((blanks, "+", remainder(_)), Codes) -> Plus = plus ; Plus = none ),
    convlist(digit, Codes, Digits).

digit(C, C) :- C >= 0'0, C =< 0'9, !.
digit(C, D) :- C >= 0x660, C =< 0x669, !, D is C-0x660+0'0.
digit(C, D) :- C >= 0x6F0, C =< 0x6F9, D is C-0x6F0+0'0.

text_codes(Text, Codes) :-
    (   is_list(Text) -> text_to_string(Text, S), string_codes(S, Codes)
    ;   must_be(atomic, Text), atom_codes(Text, Codes)
    ).
