## -*- texinfo -*-
## @deftypefn  {} {[@var{most}, @var{start}] =} weblog_peak (@var{time})
## @deftypefnx {} {[@var{most}, @var{start}] =} weblog_peak (@var{time}, @var{width})
## Return the largest number of requests in any @var{width} seconds (60 by
## default) and the second at which they begin.
##
## The window slides, so a rush that a clock minute would cut in two is counted
## whole.
## @seealso{weblog_rate, weblog_workers}
## @end deftypefn

function [most, start] = weblog_peak (time, width = 60)
  if (nargin < 1)
    print_usage ();
  endif
  most = 0;
  start = [];
  if (isempty (time))
    return;
  endif
  time = sort (floor (time(:)));
  n = numel (time);
  ## for each request, how many came before the end of its window
  upto = lookup (time, time + width - 0.5);
  [most, k] = max (upto - (0:n-1).');
  start = time(k);
endfunction

%!test
%! [m, s] = weblog_peak ([0, 50, 65, 70, 71, 200], 60);
%! assert (m, 4);
%! assert (s, 50);
%!test
%! [m, s] = weblog_peak ([5, 5, 5], 1);
%! assert ([m, s], [3, 5]);
%!test
%! time = 1000 * rand (1, 500);
%! [m, s] = weblog_peak (time, 30);
%! t = floor (time);
%! assert (m, max (arrayfun (@(x) sum (t >= x & t < x + 30), t)));
%!assert (weblog_peak ([]), 0)
%!error weblog_peak ()
