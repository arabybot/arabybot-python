## -*- texinfo -*-
## @deftypefn  {} {@var{label} =} arabic_label (@var{text})
## @deftypefnx {} {@var{label} =} arabic_label (@var{text}, @var{direction})
## Prepare Arabic for @code{title}, @code{xlabel}, @code{legend}, @code{text}
## and tick labels.
##
## The plots of Octave write one character after the other from left to right,
## so that Arabic appears in separate letters and backwards.
## @code{arabic_label} picks the joined shape of every letter and puts the
## characters in the order in which they are seen.  Numbers and words in Latin
## letters keep their own direction.  Vowel signs are left out.
##
## @var{text} is a string or a cell array of strings.  @var{direction} is
## @qcode{"rtl"}, @qcode{"ltr"} or @qcode{"auto"} (the default: the direction of
## the first letter).  Text without Arabic comes back as it was.
##
## The result is a picture of the text.  Use it in plots only, and keep the
## original for searching and saving.  The font needs the Arabic Presentation
## Forms: @code{set (gca, "fontname", "DejaVu Sans")} works on most systems.
##
## @example
## @group
## bar ([12, 30, 21]);
## set (gca, "fontname", "DejaVu Sans");
## set (gca, "xticklabel", arabic_label (@{"يناير", "فبراير", "مارس"@}));
## title (arabic_label ("مبيعات 2026"));
## @end group
## @end example
## @seealso{arabic_normalize, title, xlabel, legend}
## @end deftypefn

function label = arabic_label (text, direction = "auto")
  if (nargin < 1)
    print_usage ();
  endif
  direction = validatestring (direction, {"auto", "rtl", "ltr"});
  label = arab_each ("arabic_label", text, @(t) label_one (t, direction));
endfunction

function text = label_one (text, direction)
  codes = arab_codes (text);
  if (! any (is_arabic (codes)))
    return;
  endif
  codes = codes(! ismember (codes, [setdiff(arab_marks(), 1600), 1564, ...
                                    8203, 8206:8207, 8234:8238, 8294:8297]));
  text = arab_string (visual_order (join_letters (codes), direction));
endfunction

function yes = is_arabic (codes)
  yes = (codes >= 1536 & codes <= 1791 ...
         & ! (codes >= 1632 & codes <= 1644) & ! (codes >= 1776 & codes <= 1785)) ...
        | (codes >= 1872 & codes <= 1919) | (codes >= 2208 & codes <= 2303) ...
        | (codes >= 64336 & codes <= 65023) | (codes >= 65136 & codes <= 65276);
endfunction

## Every letter becomes the shape for its place: alone, at the end, at the
## beginning or in the middle of a joined group
function codes = join_letters (codes)
  persistent letter first joins;
  if (isempty (letter))
    ## letter, its shape when it stands alone, whether it joins the next one.
    ## The other shapes follow in the same order in Unicode.
    table = [1569,65152,0; 1570,65153,0; 1571,65155,0; 1572,65157,0; ...
             1573,65159,0; 1574,65161,1; 1575,65165,0; 1576,65167,1; ...
             1577,65171,0; 1578,65173,1; 1579,65177,1; 1580,65181,1; ...
             1581,65185,1; 1582,65189,1; 1583,65193,0; 1584,65195,0; ...
             1585,65197,0; 1586,65199,0; 1587,65201,1; 1588,65205,1; ...
             1589,65209,1; 1590,65213,1; 1591,65217,1; 1592,65221,1; ...
             1593,65225,1; 1594,65229,1; 1601,65233,1; 1602,65237,1; ...
             1603,65241,1; 1604,65245,1; 1605,65249,1; 1606,65253,1; ...
             1607,65257,1; 1608,65261,0; 1609,65263,0; 1610,65265,1; ...
             1662,64342,1; 1670,64378,1; 1688,64394,0; 1700,64362,1; ...
             1705,64398,1; 1711,64402,1; 1740,64508,1];
    letter = table(:,1).';
    first = table(:,2).';
    joins = logical (table(:,3).');
  endif

  ## Lam and alef become one sign
  lam = find (codes(1:end-1) == 1604 & ismember (codes(2:end), [1570, 1571, 1573, 1575]));
  alef = codes(lam + 1);
  [~, which] = ismember (alef, [1570, 1571, 1573, 1575]);
  codes(lam) = -which;
  codes(lam + 1) = [];

  n = numel (codes);
  [known, at] = ismember (codes, letter);
  pair = codes < 0;
  after = false (1, n);                     # reaches out to the next letter
  after(known) = joins(at(known));
  after(codes == 1600) = true;
  before = (known & codes != 1569) | pair | codes == 1600; # takes the hand of the one before
  from_before = [false, after(1:end-1)] & before;
  to_next = after & [before(2:end), false];

  shape = codes;
  ## alone 0, end 1, beginning 2, middle 3
  step = from_before + 2 * to_next;
  shape(known) = first(at(known)) + step(known);
  shape(pair) = 65269 + 2 * (-codes(pair) - 1) + from_before(pair);
  codes = shape;
endfunction

## The order in which a text of one line is seen, from left to right
function codes = visual_order (codes, direction)
  n = numel (codes);
  right = is_arabic (codes);
  digit = (codes >= 48 & codes <= 57) | (codes >= 1632 & codes <= 1641) ...
          | (codes >= 1776 & codes <= 1785);
  left = (codes >= 65 & codes <= 90) | (codes >= 97 & codes <= 122) ...
         | (codes >= 192 & codes != 215 & codes != 247 & codes < 1424) ...
         | (codes >= 7680 & codes < 8192);
  if (strcmp (direction, "auto"))
    strong = find (right | left, 1);
    base = right(strong);
  else
    base = strcmp (direction, "rtl");
  endif

  ## 1.234,5 and 10:30 are one number, and so are 50% and -3 and $20
  number = digit;
  inside = ismember (codes, [44, 46, 47, 58, 1643, 1644]);
  k = find (inside(2:end-1) & digit(1:end-2) & digit(3:end)) + 1;
  number(k) = true;
  sign_of = ismember (codes, [35, 36, 37, 43, 45, 163, 165, 176, 1642, 8240, 8364, 8722]);
  for k = find (sign_of)
    if ((k > 1 && number(k-1)) || (k < n && number(k+1)))
      number(k) = true;
    endif
  endfor

  ## Level of every character: even is read to the right, odd to the left
  level = NaN (1, n);
  level(right) = 1;
  level(left) = 2 * base;
  last = base;                              # direction of the last letter seen
  for k = 1:n
    if (right(k))
      last = true;
    elseif (left(k))
      last = false;
    elseif (number(k))
      level(k) = 2 * (last || base);
      if (! last && base)
        level(k) = 2;
      endif
    endif
  endfor

  ## Signs and spaces between two parts of one direction belong to them
  way = NaN (1, n);
  way(right | (number & level == 2)) = 1;
  way(left) = 0;
  way(number & level == 0) = 0;
  ## after Latin letters a number counts as one of them
  last = base;
  for k = 1:n
    if (right(k) || left(k))
      last = right(k);
    elseif (number(k) && ! last)
      way(k) = 0;
    endif
  endfor
  k = 1;
  while (k <= n)
    if (isnan (level(k)))
      stop = k;
      while (stop < n && isnan (level(stop+1)))
        stop++;
      endwhile
      one = base;
      two = base;
      if (k > 1)
        one = way(k-1);
      endif
      if (stop < n)
        two = way(stop+1);
      endif
      if (one == two && one != base)
        level(k:stop) = ifelse_level (one, base);
      else
        level(k:stop) = double (base);
      endif
      k = stop;
    endif
    k++;
  endwhile

  ## Brackets are turned round where the text runs to the left
  odd = mod (level, 2) == 1;
  pairs = [40, 41, 91, 93, 123, 125, 60, 62, 171, 187];
  other = [41, 40, 93, 91, 125, 123, 62, 60, 187, 171];
  [found, at] = ismember (codes, pairs);
  k = found & odd;
  codes(k) = other(at(k));

  for l = max (level):-1:1
    k = level >= l;
    begins = find (diff ([false, k]) == 1);
    ends = find (diff ([k, false]) == -1);
    for i = 1:numel (begins)
      span = begins(i):ends(i);
      codes(span) = codes(fliplr (span));
      level(span) = level(fliplr (span));
    endfor
  endfor
endfunction

function l = ifelse_level (way, base)
  if (way == 1)
    l = 1;
  else
    l = 2 * base;
  endif
endfunction

%!function text = seen (varargin)
%!  text = "";
%!  for k = 1:numel (varargin)
%!    c = varargin{k};
%!    text = [text, native2unicode(typecast (uint32 (c), "uint8"), "UTF-32LE")];
%!  endfor
%!endfunction
%!# seen from the left: teh marbuta alone, reh at the end, heh in the middle, alef at the end, qaf at the beginning, lam, alef
%!assert (arabic_label ("القاهرة"), seen ([65171, 65198, 65259 + 1, 65166, 65239, 65247, 65165]))
%!assert (arabic_label ("سلام"), seen ([65249, 65276, 65203]))
%!assert (arabic_label ("لا"), seen (65275))
%!assert (arabic_label ("Cairo 2026"), "Cairo 2026")
%!assert (arabic_label (""), "")
%!test # the number keeps its direction and stands to the left of the word
%! assert (arabic_label ("سنة 2026"), ["2026 ", arabic_label("سنة")]);
%!test
%! assert (arabic_label ("نمو 12.5%"), ["12.5% ", arabic_label("نمو")]);
%!test # a text that begins with Latin letters runs to the right
%! assert (arabic_label ("Cairo القاهرة"), ["Cairo ", arabic_label("القاهرة")]);
%!test
%! assert (arabic_label ("Cairo القاهرة", "rtl"), [arabic_label("القاهرة"), " Cairo"]);
%!test # words of a Latin name inside Arabic stay together
%! assert (arabic_label ("شركة Red Sea في مصر"), ...
%!         [arabic_label("في مصر"), " Red Sea ", arabic_label("شركة")]);
%!test # brackets open towards their text
%! assert (arabic_label ("مصر (جنيه)"), ...
%!         ["(", arabic_label("جنيه"), ") ", arabic_label("مصر")]);
%!test
%! assert (arabic_label ({"مارس", "May"}), {arabic_label("مارس"), "May"});
%!test # vowel signs are left out
%! assert (arabic_label ("مُحَمَّد"), arabic_label ("محمد"));
%!error arabic_label ()
%!error <must be a string> arabic_label (5)
%!error arabic_label ("مصر", "up")
