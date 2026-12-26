## -*- texinfo -*-
## @deftypefn  {} {[@var{values}, @var{hits}, @var{total}] =} weblog_top (@var{column})
## @deftypefnx {} {[@var{values}, @var{hits}, @var{total}] =} weblog_top (@var{column}, @var{n})
## @deftypefnx {} {[@var{values}, @var{hits}, @var{total}] =} weblog_top (@var{column}, @var{n}, @var{weight})
## Count the values of a column, the most frequent first.
##
## @var{column} is a cell array of strings or numbers.  With @var{n} only the
## first @var{n} are returned.  @var{total} is the sum of @var{weight} for each
## value, for example the bytes sent for each page.
## @seealso{weblog_read}
## @end deftypefn

function [values, hits, total] = weblog_top (column, n = Inf, weight = [])
  if (nargin < 1)
    print_usage ();
  endif
  hits = total = zeros (0, 1);
  if (isempty (column))
    values = column;
    return;
  endif
  if (isempty (weight))
    weight = ones (numel (column), 1);
  elseif (numel (weight) != numel (column))
    error ("weblog_top: WEIGHT must be as long as COLUMN");
  endif
  [values, ~, k] = unique (column(:));
  hits = accumarray (k(:), 1);
  total = accumarray (k(:), double (weight(:)));
  [hits, order] = sort (hits, "descend");
  order = order(1:min (n, numel (order)));
  hits = hits(1:numel (order));
  values = values(order);
  total = total(order);
endfunction

%!test
%! [v, h, t] = weblog_top ({"/a", "/b", "/a", "/c"}, 1, [10, 20, 30, 40]);
%! assert (v, {"/a"});
%! assert (h, 2);
%! assert (t, 40);
%!test
%! [v, h] = weblog_top ([404; 200; 200; 200]);
%! assert (v, [200; 404]);
%! assert (h, [3; 1]);
%!assert (isempty (weblog_top ({})))
%!error weblog_top ()
%!error <as long as> weblog_top ([1, 2], 1, 5)
