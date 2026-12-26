## -*- texinfo -*-
## @deftypefn {} {@var{plain} =} arabic_strip_marks (@var{text})
## Remove vowel signs, Quran marks and tatweel (the stretching line) from
## @var{text}, a string or a cell array of strings.  The letters stay as they
## were written.
## @seealso{arabic_normalize}
## @end deftypefn

function plain = arabic_strip_marks (text)
  if (nargin != 1)
    print_usage ();
  endif
  plain = arab_each ("arabic_strip_marks", text, @strip_one);
endfunction

function text = strip_one (text)
  codes = arab_codes (text);
  text = arab_string (codes(! ismember (codes, arab_marks ())));
endfunction

%!assert (arabic_strip_marks ("مُحَمَّد"), "محمد")
%!assert (arabic_strip_marks ("كتـــاب"), "كتاب")
%!assert (arabic_strip_marks ({"سَلام", "abc"}), {"سلام", "abc"})
%!assert (arabic_strip_marks (""), "")
%!error arabic_strip_marks ()
%!error <must be a string> arabic_strip_marks (5)
