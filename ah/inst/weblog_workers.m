## -*- texinfo -*-
## @deftypefn  {} {[@var{workers}, @var{waits}, @var{delay}] =} weblog_workers (@var{rate}, @var{service})
## @deftypefnx {} {[@var{workers}, @var{waits}, @var{delay}] =} weblog_workers (@var{rate}, @var{service}, @var{share})
## Return how many workers (PHP processes, for example) serve @var{rate}
## requests a second that take @var{service} seconds each, when at most
## @var{share} of them may wait (0.01 by default).
##
## @var{waits} is the share that waits with this number and @var{delay} the
## average wait of all requests in seconds.  The formula is Erlang C, which
## expects requests that come independently of each other.
## @seealso{weblog_peak}
## @end deftypefn

function [workers, waits, delay] = weblog_workers (rate, service, share = 0.01)
  if (nargin < 2)
    print_usage ();
  elseif (rate < 0 || service < 0 || share <= 0 || share > 1)
    error ("weblog_workers: RATE and SERVICE must not be negative, SHARE must be in (0, 1]");
  endif
  busy = rate * service;            # workers that are busy on average
  workers = 0;
  waits = double (busy > 0);
  delay = 0;
  blocked = 1;                      # Erlang B
  while (waits > share)
    workers++;
    blocked = busy * blocked / (workers + busy * blocked);
    if (workers > busy)
      waits = workers * blocked / (workers - busy * (1 - blocked));
      delay = waits * service / (workers - busy);
    endif
  endwhile
endfunction

%!test # one worker that is busy half of the time: half of the requests wait
%! [w, p, d] = weblog_workers (0.5, 1, 0.5);
%! assert (w, 1);
%! assert (p, 0.5, 1e-12);
%! assert (d, 1, 1e-12);
%!test # two workers, load 1: Erlang C is 1/3
%! [w, p] = weblog_workers (1, 1, 0.4);
%! assert (w, 2);
%! assert (p, 1/3, 1e-12);
%!assert (weblog_workers (0, 1), 0)
%!error weblog_workers (1)
%!error <must not be negative> weblog_workers (-1, 1)
