## -*- texinfo -*-
## @deftypefn  {} {[@var{letters}, @var{count}] =} arabic_letters (@var{text})
## @deftypefnx {} {[@var{letters}, @var{count}] =} arabic_letters (@var{text}, @var{n})
## Count the Arabic letters of @var{text}, the most frequent first.
##
## @var{letters} is a column of strings and @var{count} their numbers.  Vowel
## signs and tatweel are not letters.  With @var{n}, only the first @var{n}
## are returned.
##
## @example
## @group
## [letters, count] = arabic_letters (fileread ("book.txt"), 10);
## bar (count);
## set (gca, "xticklabel", arabic_label (letters));
## @end group
## @end example
## @seealso{arabic_label}
## @end deftypefn

function [letters, count] = arabic_letters (text, n = Inf)
  if (nargin < 1)
    print_usage ();
  endif
  if (iscellstr (text))
    text = strjoin (text(:).', " ");
  elseif (! ischar (text))
    error ("arabic_letters: TEXT must be a string or a cell array of strings");
  endif
  codes = arab_codes (text);
  codes = codes((codes >= 1568 & codes <= 1599) | (codes >= 1601 & codes <= 1610)
                | (codes >= 1646 & codes <= 1647) | (codes >= 1649 & codes <= 1747)
                | codes == 1749);
  letters = cell (0, 1);
  count = zeros (0, 1);
  if (isempty (codes))
    return;
  endif
  [value, ~, k] = unique (codes);
  count = accumarray (k(:), 1);
  [count, order] = sort (count, "descend");
  value = value(order);
  n = min (n, numel (value));
  count = count(1:n);
  letters = arrayfun (@arab_string, value(1:n).', "UniformOutput", false);
endfunction

%!test
%! [letters, count] = arabic_letters ("بابا وماما");
%! assert (letters{1}, "ا");
%! assert (count(1), 4);
%! assert (sum (count), 9);
%!test
%! [letters, count] = arabic_letters ({"سلام", "سـلامٌ"}, 2);
%! assert (size (letters), [2, 1]);
%! assert (count, [2; 2]);
%!test
%! [letters, count] = arabic_letters ("hello 123");
%! assert (isempty (letters) && isempty (count));
%!error arabic_letters ()
