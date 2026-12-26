## -*- texinfo -*-
## @deftypefn  {} {@var{found} =} arabic_contains (@var{text}, @var{word})
## @deftypefnx {} {@var{found} =} arabic_contains (@var{text}, @var{word}, @var{keep_teh_marbuta})
## Return true for every @var{text} in which @var{word} stands, whatever the
## spelling of either.  @var{text} is a string or a cell array of strings.
## An empty @var{word} is found nowhere.
## @seealso{arabic_normalize}
## @end deftypefn

function found = arabic_contains (text, word, keep_teh_marbuta = false)
  if (nargin < 2)
    print_usage ();
  elseif (! ischar (word))
    error ("arabic_contains: WORD must be a string");
  endif
  text = arabic_normalize (text, keep_teh_marbuta);
  word = arabic_normalize (word, keep_teh_marbuta);
  if (ischar (text))
    text = {text};
  endif
  if (isempty (word))
    found = false (size (text));
  else
    found = ! cellfun (@isempty, strfind (text, word));
  endif
endfunction

%!assert (arabic_contains ({"مدرسة النيل", "مكتب البريد"}, "مدرسه"), [true, false])
%!assert (arabic_contains ("شارع الأهرام", "الاهرام"), true)
%!assert (arabic_contains ("شارع", ""), false)
%!error arabic_contains ("شارع")
%!error <WORD must be> arabic_contains ("شارع", 5)
