## -*- texinfo -*-
## @deftypefn  {} {@var{same} =} arabic_normalize (@var{text})
## @deftypefnx {} {@var{same} =} arabic_normalize (@var{text}, @var{keep_teh_marbuta})
## Give one spelling to words that people write in several ways, for comparing,
## grouping and joining.
##
## The forms of alef become a bare alef, alef maqsura becomes yeh and teh
## marbuta becomes heh, unless @var{keep_teh_marbuta} is true.  Vowel signs,
## tatweel and invisible signs go, digits become 0-9, Latin letters small, and
## several spaces one.  @var{text} is a string or a cell array of strings.
##
## Show people the text as it was written; the result is for the computer.
##
## @example
## @group
## names = @{"أحمد", "احمد", "أحْمَد"@};
## numel (unique (arabic_normalize (names)))
##    @result{} 1
## @end group
## @end example
## @seealso{arabic_contains, unique}
## @end deftypefn

function same = arabic_normalize (text, keep_teh_marbuta = false)
  if (nargin < 1)
    print_usage ();
  endif
  same = arab_each ("arabic_normalize", text, ...
                    @(t) arab_string (arab_fold (arab_codes (t), ...
                                                 keep_teh_marbuta)));
endfunction

%!assert (numel (unique (arabic_normalize ({"أحمد", "احمد", "أحْمَد", " احمد "}))), 1)
%!assert (arabic_normalize ("مكتبة  القاهرةِ"), "مكتبه القاهره")
%!assert (arabic_normalize ("مكتبة", true), "مكتبة")
%!assert (arabic_normalize ("مصطفى"), "مصطفي")
%!assert (arabic_normalize ("Room ٢٠١"), "room 201")
%!assert (arabic_normalize (""), "")
%!assert (arabic_normalize ("  "), "")
%!error arabic_normalize ()
