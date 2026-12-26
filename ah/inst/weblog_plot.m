## -*- texinfo -*-
## @deftypefn  {} {} weblog_plot (@var{visits})
## @deftypefnx {} {} weblog_plot (@var{visits}, @var{step})
## @deftypefnx {} {@var{h} =} weblog_plot (@dots{})
## Draw the requests of every interval of @var{step} seconds, one line for each
## kind of answer: 2xx, 3xx, 4xx and 5xx.  Without @var{step}, one that gives at
## most 200 points is chosen.  @var{h} holds the lines.
## @seealso{weblog_read, weblog_rate}
## @end deftypefn

function h = weblog_plot (visits, step = [])
  if (nargin < 1)
    print_usage ();
  elseif (isempty (visits.time))
    error ("weblog_plot: there are no requests to draw");
  endif
  if (isempty (step))
    steps = [1, 10, 60, 600, 3600, 86400];
    span = max (visits.time) - min (visits.time);
    step = steps([find(span ./ steps <= 200, 1), numel(steps)](1));
  endif
  kinds = [2, 3, 4, 5];
  names = {"2xx answered", "3xx moved", "4xx refused or not found", "5xx failed"};
  colors = [42, 120, 214; 138, 138, 133; 237, 161, 0; 208, 59, 59] / 255;
  start = weblog_rate (visits.time, step);
  hours = (start - start(1)) / 3600;
  place = (floor (visits.time / step) * step - start(1)) / step + 1;
  lines = [];
  shown = {};
  ax = newplot ();
  held = ishold (ax);
  hold (ax, "on");
  for k = 1:4
    these = floor (visits.status / 100) == kinds(k);
    if (any (these))
      hits = accumarray (place(these), 1, [numel(start), 1]);
      lines(end+1) = plot (ax, hours, hits, "linewidth", 2, "color", colors(k,:));
      shown{end+1} = names{k};
    endif
  endfor
  if (! held)
    hold (ax, "off");
  endif
  grid (ax, "on");
  legend (ax, lines, shown, "location", "northwest");
  units = {"day", "hour", "minute", "second"};
  long = [86400, 3600, 60, 1];
  k = find (mod (step, long) == 0, 1);
  if (isempty (k))
    k = 4;
  endif
  every = step / long(k);
  if (every == 1)
    title (ax, ["Requests per " units{k}]);
  else
    title (ax, sprintf ("Requests per %g %ss", every, units{k}));
  endif
  xlabel (ax, ["Hours since ", ...
               datestr(datenum (1970, 1, 1) + start(1) / 86400, "yyyy-mm-dd HH:MM"), " UTC"]);
  if (nargout > 0)
    h = lines;
  endif
endfunction

%!test
%! visits.time = [0; 30; 90; 100; 4000];
%! visits.status = [200; 200; 404; 200; 500];
%! f = figure ("visible", "off");
%! unwind_protect
%!   h = weblog_plot (visits, 60);
%!   assert (numel (h), 3);
%!   assert (sum (get (h(1), "ydata")), 3);
%!   assert (get (get (gca, "title"), "string"), "Requests per minute");
%! unwind_protect_cleanup
%!   close (f);
%! end_unwind_protect
%!error weblog_plot ()
