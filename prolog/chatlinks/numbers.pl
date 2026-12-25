/*  Telephone numbers: which digits a country writes, and how many.

    Made from libphonenumber (Apache License 2.0) by ArabyBot, December 2026.
    A pattern is a list. `d` is any digit, `in(Digits)` one of these, `rep(Min,Max,P)` P that many times
    and `alt(Patterns)` one of these patterns.
*/

:- module(chatlinks_numbers, [arab_country/5, number_length/2]).

%!  arab_country(?Country, ?Name, ?Code, ?HomeZero, ?Patterns)
%
%   Country is an ISO 3166 code in small letters. HomeZero is `zero` when a mobile number is written with a zero
%   before it inside the country. Patterns is mobile(Pattern)-other(Pattern), both without the zero and the code.

arab_country(eg, 'Egypt', 20, zero,
    mobile([1,in([0,1,2,5]),rep(8,8,d)])-
    other([alt([[1,3,in([2,3]),rep(6,6,d)],[alt([[1,5],[5,7]]),rep(6,7,d)],[alt([[2,d],[3],[4,in([0,5,6,7,8])],[5,in([0,5])],[6,in([2,4,5,6,8,9])],[8,in([2,4,6,8])],[9,in([2,3,5,6,7])]]),rep(7,7,d)],[8,0,0,rep(7,7,d)],[9,0,0,rep(7,7,d)]])])).
arab_country(sa, 'Saudi Arabia', 966, zero,
    mobile([5,alt([[7,9,in([0,1,2,3,4,5,6,7,8]),rep(5,5,d)],[alt([[in([0,1,3,4,5,6,8,9]),d],[7,in([0,1,2,3,4,5,6,7,8])]]),rep(6,6,d)]])])-
    other([alt([[1,alt([[1,d],[2,in([2,4,5,6,7,8])],[3,in([3,5,6,7,8])],[4,in([3,4,5,6,8])],[6,in([2,3,4,5])],[7,in([2,3,5,6,7])]]),rep(6,6,d)],[8,0,0,rep(7,7,d)],[9,2,5,rep(6,6,d)],[9,2,0,rep(6,6,d)]])])).
arab_country(ae, 'United Arab Emirates', 971, zero,
    mobile([5,in([0,2,3,4,5,6,8]),rep(7,7,d)])-
    other([alt([[in([2,3,4,6,7,9]),in([2,3,4,5,6,7,8]),rep(6,6,d)],[4,0,0,rep(6,6,d)],[8,0,0,rep(2,9,d)],[9,0,0,in([0,2]),rep(5,5,d)],[7,0,0,in([0,5]),rep(5,5,d)],[6,0,0,in([2,5]),rep(5,5,d)]])])).
arab_country(kw, 'Kuwait', 965, none,
    mobile([alt([[4,1,d,d],[5,alt([[alt([[in([0,5]),d],[1,in([0,1,2,3,4,5,6,7])],[6,in([5,6])]]),d],[2,alt([[2,2],[5,in([2,5])]])],[7,alt([[5,5],[7,7]])],[8,8,in([5,8])],[9,9,9]])],[6,alt([[alt([[0,in([0,3,4,6,7,9])],[5,in([0,1,5,6,7,8,9])],[6,d]]),d],[1,alt([[0,0],[1,1],[6,in([1,6])]])],[2,in([2,6]),2],[3,in([3,6]),3],[4,in([4,6]),4],[7,alt([[0,in([0,1,3,4,5,6,7,8,9])],[in([6,7]),d]])],[8,in([6,8]),8],[9,alt([[in([0,6,9]),d],[3,in([0,3,9])]])]])],[9,alt([[alt([[in([0,4,6,7,9]),d],[8,in([0,5,7,8,9])]]),d],[1,alt([[0,0],[1,in([0,1])],[9,9]])],[2,alt([[0,0],[2,d]])],[3,alt([[0,0],[3,in([0,3])]])],[5,alt([[0,0],[5,d]])]])]]),rep(4,4,d)])-
    other([alt([[2,alt([[in([2,3]),d,d],[4,alt([[in([1,2,3,5,6,7,8,9]),d],[4,4]])],[5,alt([[0,in([0,3,4])],[in([2,3,4,6]),d],[5,in([1,2,3])],[7,in([1,2,3,4,5,6,7])]])]]),rep(4,4,d)],[1,8,rep(5,5,d)]])])).
arab_country(qa, 'Qatar', 974, none,
    mobile([in([3,5,6,7]),rep(7,7,d)])-
    other([alt([[4,alt([[alt([[in([0,1,4]),d,d],[9,9,9]]),d],[2,0,2,2]]),rep(3,3,d)],[8,0,0,rep(4,4,d)],[alt([[0,0,8,0,in([0,1])],[8,0,0]]),rep(6,6,d)]])])).
arab_country(bh, 'Bahrain', 973, none,
    mobile([alt([[3,alt([[in([0,1,2,3,4,5,6,7,9]),d],[8,in([0,1,2,3,4,5,7,8,9])]]),d],[6,alt([[3,alt([[0,0],[3,3],[6,in([1,6])]])],[4,4,1],[6,alt([[3,in([0,3,4,5,6,7,8,9])],[in([6,9]),d],[7,in([0,1,2,3,4,5,6,8,9])]])]])]]),rep(4,4,d)])-
    other([alt([[alt([[1,alt([[3,in([1,3,5,6])],[6,in([0,1,5,6])],[7,d]]),d],[6,alt([[1,in([1,6]),d],[5,0,0],[6,alt([[0,d],[3,in([1,2])],[4,4],[5,5],[7,in([7,8,9])],[8,8]])],[9,in([6,9]),in([6,9])]])],[7,alt([[in([0,7]),d,d],[1,alt([[1,1],[7,8]])]])]]),rep(4,4,d)],[8,in([0,2,3,6,9]),rep(6,6,d)],[alt([[8,7],[9,in([0,1,2,3,4,5,6,7,8])]]),rep(6,6,d)],[8,4,rep(6,6,d)]])])).
arab_country(om, 'Oman', 968, none,
    mobile([alt([[alt([[1,5,0,5],[9,0,in([1,2,3,4,5,6,7,8,9]),d]]),rep(4,4,d)],[alt([[7,in([1,2,4,5,6,7,8,9])],[9,in([1,2,3,4,5,6,7,8,9])]]),rep(6,6,d)]])])-
    other([alt([[2,in([1,2,3,4,5,6]),rep(6,6,d)],[8,0,0,7,rep(4,5,d)],[alt([[5,0,0],[8,0,0,in([0,5])]]),rep(4,4,d)],[9,0,0,rep(5,5,d)]])])).
arab_country(jo, 'Jordan', 962, zero,
    mobile([alt([[4,2,7],[7,alt([[1,1],[in([2,9]),d],[in([7,8]),in([0,1,2,5,6,7,8,9])]])]]),rep(6,6,d)])-
    other([alt([[8,7,alt([[0,0,0],[9,0,in([0,1])]]),rep(3,3,d)],[alt([[2,alt([[6,alt([[2,in([0,1,2,3,5,6,7,8,9])],[3,in([0,1,2,3,4,5,7,8])],[4,in([2,4,5,6,7])],[5,in([0,1,2,4,5,6,7,8])],[in([6,7,8]),in([0,2,3])],[9,in([0,1,2,3])]])],[7,alt([[0,in([1,2,3,4,5,6,7,9])],[1,0],[2,in([0,1,4,5,6,7])],[3,in([0,1,2,3,4,5,6,8,9])],[4,in([0,1,9])],[5,in([0,1,2,3,5,7,8])]])]])],[3,2,alt([[0,in([1,2,3,4,5,6,9])],[1,in([1,2,3,5,6,7])],[2,in([0,2,4,5,6,7])],[3,d],[4,in([0,1,2,3])],[in([5,6,7]),in([0,2,3])]])],[5,3,alt([[0,in([0,1,2,3])],[in([1,3]),in([0,2,3])],[2,in([0,1,2,3,4,5,9])],[4,9],[5,in([0,1,2,3,5,6,7,8,9])],[6,in([1,5])],[7,in([4,5])],[8,in([1,2,3,4,5,6])],[9,in([0,1,2,3,6,7,8,9])]])],[6,alt([[2,alt([[in([0,5]),0],[2,2]])],[3,alt([[0,0],[3,3]])],[4,alt([[0,in([0,1,2,5])],[1,in([2,3,4,5,6,7])],[2,in([0,5,6,9])],[in([3,8]),in([0,7,8,9])],[4,in([0,2,5,6,8,9])],[6,in([0,1,2,3,4,5,8,9])],[7,d],[9,in([0,1,2])]])],[5,alt([[in([0,1]),in([0,5,6])],[2,in([0,3,4])],[3,in([0,1,2,3,4,5,7,8,9])],[4,in([1,7,8])],[5,in([0,1,2,3,4,5,6,9])],[6,in([0,1,2,3,5,6,7,8,9])],[7,in([1,2,3,7,9])],[8,in([0,1,2,3,4,5,6,8])],[9,in([0,2,3,9])]])]])],[8,7,alt([[2,0],[7,in([0,7,8])],[9,9]])]]),rep(4,4,d)],[8,0,rep(6,6,d)],[9,rep(7,7,d)],[8,5,rep(6,6,d)],[8,alt([[1,0],[8,d]]),rep(5,5,d)],[7,0,rep(7,7,d)]])])).
arab_country(lb, 'Lebanon', 961, zero,
    mobile([alt([[alt([[3],[8,1]]),d],[7,alt([[in([0,1]),d],[6,in([0,1,3,4,5,6,7,8,9])],[8,in([7,8,9])],[9,in([0,1,2,3,4])]])]]),rep(5,5,d)])-
    other([alt([[7,alt([[6,2],[8,in([0,1,2,3,4,5,6])],[9,in([0,4,5,6,7,8,9])]]),rep(4,4,d)],[alt([[in([1,4,5,6,9]),d],[2,alt([[in([1,4,5,6,9]),d],[in([7,8]),in([1,2,3,4,5,6,7,8,9])]])],[7,in([2,3,4,5,7])],[8,in([0,2,3,4,5,6,7,8,9])]]),rep(5,5,d)],[9,in([0,1]),rep(6,6,d)],[8,0,rep(6,6,d)]])])).
arab_country(ps, 'Palestine', 970, zero,
    mobile([5,in([6,9]),rep(7,7,d)])-
    other([alt([[alt([[2,2,in([2,3,4,7,8,9])],[4,2,in([4,5])],[8,2,in([0,1,4,5,6,8])],[9,2,in([3,5,6,9])]]),rep(5,5,d)],[1,8,0,0,rep(6,6,d)],[1,7,0,0,rep(6,6,d)]])])).
arab_country(iq, 'Iraq', 964, zero,
    mobile([7,in([3,4,5,6,7,8,9]),rep(8,8,d)])-
    other([alt([[1,rep(7,7,d)],[alt([[2,in([1,3,4,5])],[3,in([0,2,3,6,7])],[4,in([0,2,3])],[5,in([0,3])],[6,in([0,2,6])]]),rep(6,7,d)]])])).
arab_country(sy, 'Syria', 963, zero,
    mobile([alt([[5,0],[9,in([0,3,4,5,6,8,9])]]),rep(7,7,d)])-
    other([alt([[alt([[1,alt([[in([1,4,7,8]),d],[in([2,3,5,6])]])],[2,1,d],[3,alt([[in([1,3]),d],[4]])],[4,in([1,3,4])],[5,in([1,2,3])]]),rep(6,6,d)],[2,in([1,2,3,4,5]),rep(6,6,d)]])])).
arab_country(ye, 'Yemen', 967, zero,
    mobile([7,in([0,1,2,3,7,8]),rep(7,7,d)])-
    other([alt([[7,8,in([0,1,2,3,4,5,6,7]),rep(4,4,d)],[1,7,rep(6,6,d)],[alt([[in([1,2]),in([2,3,4,5,6,8])],[3,in([2,3,5,8])],[4,in([2,3,4,5,8])],[5,in([2,3,4,5,6])],[6,in([3,4,5,8])],[7,in([2,4,5,6])]]),rep(5,5,d)]])])).
arab_country(ma, 'Morocco', 212, zero,
    mobile([alt([[6,alt([[in([0,1,2,3,4,5,6,7,9]),d],[8,in([0,1,2,4,7,8,9])]])],[7,alt([[in([0,1,6,7,8]),d],[2,in([0,1,2,3,4,5,6,7,8])],[3,in([0,1])],[5,in([0,1,2,3,4,5])]])]]),rep(6,6,d)])-
    other([alt([[5,alt([[alt([[1,8],[4,in([0,6,7,9])],[5,in([0,3])]]),d],[2,alt([[in([0,1,2,5,6,7,9]),d],[3,in([1,2,3,4,5,7,8])],[4,in([0,2,3,4,6,7,8])],[8,in([0,2,3,5,6,7,8,9])]])],[3,alt([[in([0,1,2,3,4,7]),d],[5,in([0,2,3,4,5,6,7,8,9])],[6,in([0,2,3,4,5,6,7,8])],[8,in([0,1,4,5,6,7,8,9])],[9,in([3,4,5,6,7,8,9])]])]]),rep(5,5,d)],[8,0,in([0,1,2,3,4,5,6,7]),rep(6,6,d)],[8,9,rep(7,7,d)],[alt([[5,9,2,alt([[4,in([0,1,2])],[9,3]])],[8,0,in([8,9]),d,d]]),rep(4,4,d)]])])).
arab_country(dz, 'Algeria', 213, zero,
    mobile([alt([[5,alt([[4,in([0,1,2,9])],[6,in([0,1,2,3,4,5])]]),rep(6,6,d)],[alt([[5,5],[6,d],[7,in([7,8,9])]]),rep(7,7,d)]])])-
    other([alt([[alt([[in([1,2,3,4]),d,d],[9,6,1,9]]),rep(5,5,d)],[8,0,0,rep(6,6,d)],[8,0,in([3,4,5,6,8,9]),1,rep(5,5,d)],[8,0,in([1,2]),1,rep(5,5,d)],[9,8,in([2,3]),rep(6,6,d)]])])).
arab_country(tn, 'Tunisia', 216, none,
    mobile([alt([[3,alt([[0,0,1],[in([1,2]),4,0]]),rep(4,4,d)],[alt([[alt([[in([2,5,9]),d],[4,in([0,1,2,3,4,5,6,7,8])]]),d],[3,alt([[1,in([1,2,3,5])],[6,in([0,1,2,3,4])],[9,1]])]]),rep(5,5,d)]])])-
    other([alt([[8,1,2,0,0,rep(3,3,d)],[alt([[3,in([0,1,2])],[7,d]]),rep(6,6,d)],[8,0,1,0,rep(4,4,d)],[8,8,rep(6,6,d)],[8,in([1,2]),1,0,rep(4,4,d)]])])).
arab_country(ly, 'Libya', 218, zero,
    mobile([9,in([1,2,3,4,5,6]),rep(7,7,d)])-
    other([alt([[2,alt([[0,in([5,6])],[in([1,2,3,4,5,6]),d],[7,in([1,2,4,5,7,9])],[8,in([1,2,4])]])],[3,alt([[1,d],[2,in([2,3,5,6])]])],[4,alt([[in([1,7]),d],[2,in([1,2,3,5,7])],[5,in([2,3,4])],[8,in([1,2,4])]])],[5,alt([[in([1,3,4,7]),d],[2,in([1,2,3,4,6,9])],[5,in([1,3,4,5])],[8,in([1,2,3,4])]])],[6,alt([[in([1,2,3,4,7,9]),d],[5,in([2,3,4,5,7])],[8,in([1,2,3,4,5])]])],[7,alt([[in([1,3]),d],[2,in([1,3,4,5,6,7,9])]])],[8,alt([[in([1,2,4]),d],[5,in([1,2,4])],[8,4]])]]),rep(6,6,d)])).
arab_country(sd, 'Sudan', 249, zero,
    mobile([alt([[1,in([0,1,2])],[9,in([0,1,2,3,5,6,9])]]),rep(7,7,d)])-
    other([1,alt([[5,d],[8,in([3,5,6,7])]]),rep(6,6,d)])).
arab_country(mr, 'Mauritania', 222, none,
    mobile([alt([[in([2,3,4]),in([0,1,2,3,4,6,7,8,9])],[7,7]]),rep(6,6,d)])-
    other([alt([[alt([[2,5,in([0,8])],[3,5,d],[4,5,in([1,2,3,4,5,6,7])]]),rep(5,5,d)],[8,0,0,rep(5,5,d)]])])).
arab_country(so, 'Somalia', 252, zero,
    mobile([alt([[alt([[alt([[1,5],[alt([[3,in([5,9])],[4,in([8,9])],[6,d],[7,in([0,1,2,3,5,6,7,8,9])],[8,in([0,8])]]),d],[9,alt([[0,d],[in([2,3,4,5,6,7,8,9])]])]]),d],[2,alt([[4,d],[8]])]]),rep(5,5,d)],[alt([[in([6,7]),d,d],[9,0,4]]),rep(5,5,d)]])])-
    other([alt([[alt([[1,d],[2,in([0,1,2,3,4,5,6,7,9])],[3,in([0,1,2,3,4,6,7,8])],[4,in([0,1,2,3,4,5,6,7])],[5,in([5,7,8,9])]]),rep(5,5,d)],[alt([[in([1,3,4]),d],[8,in([1,2,5])]]),rep(4,4,d)]])])).
arab_country(dj, 'Djibouti', 253, none,
    mobile([7,7,rep(6,6,d)])-
    other([2,alt([[1,in([2,3,4,5])],[7,in([4,5])]]),rep(5,5,d)])).
arab_country(km, 'Comoros', 269, none,
    mobile([in([3,4]),rep(6,6,d)])-
    other([alt([[7,in([4,5,6,7]),rep(5,5,d)],[8,rep(6,6,d)]])])).

%!  number_length(?Code, ?Lengths)
%
%   How many digits follow the country code, for the countries that are not above.

number_length(1, [7,10]).
number_length(7, [10,14]).
number_length(27, [5,6,7,8,9,10]).
number_length(30, [10,11,12]).
number_length(31, [5,6,7,8,9,10,11]).
number_length(32, [8,9]).
number_length(33, [9]).
number_length(34, [9]).
number_length(36, [8,9]).
number_length(39, [6,7,8,9,10,11,12]).
number_length(40, [6,9]).
number_length(41, [9]).
number_length(43, [4,5,6,7,8,9,10,11,12,13]).
number_length(44, [7,9,10]).
number_length(45, [8]).
number_length(46, [6,7,8,9]).
number_length(47, [5,8]).
number_length(48, [7,9,10]).
number_length(49, [5,6,7,8,9,10,11,12,13,14,15]).
number_length(51, [8,9]).
number_length(52, [10]).
number_length(53, [6,7,8,10]).
number_length(54, [10,11]).
number_length(55, [8,9,10,11]).
number_length(56, [9,10,11]).
number_length(57, [8,10,11]).
number_length(58, [10]).
number_length(60, [8,9,10]).
number_length(61, [6,7,8,9,10,12]).
number_length(62, [7,8,9,10,11,12,13,14,15,16,17]).
number_length(63, [6,8,9,10,11,12,13]).
number_length(64, [5,6,7,8,9,10]).
number_length(65, [8,10,11]).
number_length(66, [8,9,10,13]).
number_length(81, [8,9,10,11,12,13,14,15,16,17]).
number_length(82, [5,6,8,9,10,11,12,13,14]).
number_length(84, [7,8,9,10]).
number_length(86, [7,8,9,10,11,12]).
number_length(90, [7,10,12,13]).
number_length(91, [8,9,10,11,12,13]).
number_length(92, [8,9,10,11,12]).
number_length(93, [9]).
number_length(94, [9]).
number_length(95, [6,7,8,9,10]).
number_length(98, [4,5,6,7,10]).
number_length(211, [9]).
number_length(220, [7,9]).
number_length(221, [9]).
number_length(223, [8]).
number_length(224, [8,9]).
number_length(225, [10]).
number_length(226, [8]).
number_length(227, [8]).
number_length(228, [8]).
number_length(229, [10]).
number_length(230, [7,8,10]).
number_length(231, [7,8,9]).
number_length(232, [8]).
number_length(233, [8,9]).
number_length(234, [10,11,12,13,14]).
number_length(235, [8]).
number_length(236, [8]).
number_length(237, [8,9]).
number_length(238, [7]).
number_length(239, [7]).
number_length(240, [9]).
number_length(241, [7,8]).
number_length(242, [9]).
number_length(243, [7,8,9,10]).
number_length(244, [9]).
number_length(245, [7,9]).
number_length(246, [7]).
number_length(247, [5,6]).
number_length(248, [7]).
number_length(250, [8,9]).
number_length(251, [9]).
number_length(254, [7,8,9,10]).
number_length(255, [9]).
number_length(256, [9]).
number_length(257, [8]).
number_length(258, [8,9]).
number_length(260, [9]).
number_length(261, [9]).
number_length(262, [9]).
number_length(263, [7,9,10]).
number_length(264, [8,9]).
number_length(265, [7,9]).
number_length(266, [8]).
number_length(267, [7,8,10]).
number_length(268, [8]).
number_length(290, [4,5]).
number_length(291, [7]).
number_length(297, [7]).
number_length(298, [6]).
number_length(299, [6]).
number_length(350, [8]).
number_length(351, [9]).
number_length(352, [4,5,6,7,8,9,10,11]).
number_length(353, [7,8,9,10]).
number_length(354, [7,9]).
number_length(355, [6,7,8,9]).
number_length(356, [8]).
number_length(357, [8]).
number_length(358, [5,6,7,8,9,10,11,12]).
number_length(359, [6,7,8,9,12]).
number_length(370, [8]).
number_length(371, [8]).
number_length(372, [7,8,10]).
number_length(373, [8]).
number_length(374, [8]).
number_length(375, [6,7,8,9,10,11]).
number_length(376, [6,8,9]).
number_length(377, [8,9]).
number_length(378, [8,10]).
number_length(380, [9,10]).
number_length(381, [6,7,8,9,10,11,12]).
number_length(382, [8,9]).
number_length(383, [8,9,10,11,12]).
number_length(385, [7,8,9]).
number_length(386, [6,7,8]).
number_length(387, [8,9]).
number_length(389, [8]).
number_length(420, [9]).
number_length(421, [6,7,9]).
number_length(423, [7,9]).
number_length(500, [5]).
number_length(501, [7,11]).
number_length(502, [8,11]).
number_length(503, [7,8,11]).
number_length(504, [8,11]).
number_length(505, [8]).
number_length(506, [8,10]).
number_length(507, [7,8,10,11]).
number_length(508, [6,9]).
number_length(509, [8]).
number_length(590, [9]).
number_length(591, [8,9]).
number_length(592, [7]).
number_length(593, [8,9,10,11]).
number_length(594, [9]).
number_length(595, [6,7,8,9,10,11]).
number_length(596, [9]).
number_length(597, [6,7]).
number_length(598, [4,5,6,7,8,9,10,11,12,13]).
number_length(599, [7,8]).
number_length(670, [7,8]).
number_length(672, [6]).
number_length(673, [7]).
number_length(674, [7]).
number_length(675, [7,8]).
number_length(676, [5,7]).
number_length(677, [5,7]).
number_length(678, [5,7]).
number_length(679, [7,11]).
number_length(680, [7]).
number_length(681, [6,9]).
number_length(682, [5]).
number_length(683, [4,7]).
number_length(685, [5,6,7,10]).
number_length(686, [5,8]).
number_length(687, [6]).
number_length(688, [5,6,7]).
number_length(689, [6,8,9]).
number_length(690, [4,5,6,7]).
number_length(691, [7]).
number_length(692, [7]).
number_length(800, [8]).
number_length(808, [8]).
number_length(850, [8,10]).
number_length(852, [8,9]).
number_length(853, [7,8]).
number_length(855, [8,9,10]).
number_length(856, [8,9,10]).
number_length(870, [9,12]).
number_length(878, [12]).
number_length(880, [6,7,8,9,10]).
number_length(881, [9,10]).
number_length(882, [7,8,9,10,11,12]).
number_length(883, [8,9,10,11,12]).
number_length(886, [8,9,10,11]).
number_length(888, [11]).
number_length(960, [7,10]).
number_length(972, [7,8,9,10,11,12]).
number_length(975, [7,8]).
number_length(976, [8,9,10]).
number_length(977, [8,10,11]).
number_length(979, []).
number_length(992, [9]).
number_length(993, [8]).
number_length(994, [9]).
number_length(995, [9]).
number_length(996, [9,10]).
number_length(998, [9]).
