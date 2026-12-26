## -*- texinfo -*-
## @deftypefn  {} {@var{written} =} arabic_digits (@var{text})
## @deftypefnx {} {@var{written} =} arabic_digits (@var{text}, @var{digits})
## Write the numbers in @var{text} with other digits.
##
## @var{digits} is @qcode{"ascii"} (0-9, the default), @qcode{"arabic"} for the
## digits of Egypt and the Gulf, or @qcode{"persian"}.  With @qcode{"ascii"} the
## Arabic decimal and thousands separators become a point and a comma, so that
## @code{str2double} can read the result.
## @seealso{str2double}
## @end deftypefn

function written = arabic_digits (text, digits = "ascii")
  if (nargin < 1)
    print_usage ();
  endif
  digits = validatestring (digits, {"ascii", "arabic", "persian"});
  written = arab_each ("arabic_digits", text, @(t) digits_one (t, digits));
endfunction

function text = digits_one (text, digits)
  codes = arab_codes (text);
  value = -ones (size (codes));
  for zero = [48, 1632, 1776]
    k = codes >= zero & codes <= zero + 9;
    value(k) = codes(k) - zero;
  endfor
  switch (digits)
    case "ascii"
      base = 48;
      codes(codes == 1643) = 46;
      codes(codes == 1644) = 44;
    case "arabic"
      base = 1632;
    case "persian"
      base = 1776;
  endswitch
  codes(value >= 0) = base + value(value >= 0);
  text = arab_string (codes);
endfunction

%!assert (arabic_digits ("١٢٣ جنيه"), "123 جنيه")
%!assert (str2double (arabic_digits ("١٬٢٣٤٫٥")), 1234.5)
%!assert (arabic_digits ("سنة 2026", "arabic"), "سنة ٢٠٢٦")
%!assert (arabic_digits ("۱۴۰۵"), "1405")
%!assert (arabic_digits ("15", "persian"), "۱۵")
%!error arabic_digits ()
%!error arabic_digits ("1", "roman")
