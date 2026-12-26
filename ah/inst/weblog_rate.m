## -*- texinfo -*-
## @deftypefn  {} {[@var{start}, @var{hits}] =} weblog_rate (@var{time})
## @deftypefnx {} {[@var{start}, @var{hits}] =} weblog_rate (@var{time}, @var{step})
## Count the requests in every interval of @var{step} seconds (3600 by default),
## also in those without any.  @var{start} is the first second of each interval.
## @seealso{weblog_peak, weblog_plot}
## @end deftypefn

function [start, hits] = weblog_rate (time, step = 3600)
  if (nargin < 1)
    print_usage ();
  endif
  start = hits = zeros (0, 1);
  if (isempty (time))
    return;
  endif
  interval = floor (time(:) / step);
  first = min (interval);
  hits = accumarray (interval - first + 1, 1);
  start = (first + (0:numel (hits) - 1).') * step;
endfunction

%!test
%! [s, h] = weblog_rate ([0, 10, 59, 185], 60);
%! assert (s, [0; 60; 120; 180]);
%! assert (h, [3; 0; 0; 1]);
%!assert (isempty (weblog_rate ([])))
%!error weblog_rate ()
