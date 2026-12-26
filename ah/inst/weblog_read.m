## -*- texinfo -*-
## @deftypefn {} {@var{visits} =} weblog_read (@var{file})
## Read an access log in the Common or the Combined Log Format, which Apache,
## Nginx and LiteSpeed write.
##
## @var{visits} is a struct with one column for each part of a line:
## @code{address}, @code{user}, @code{method}, @code{path}, @code{query},
## @code{referer} and @code{agent} are cell arrays of strings, @code{time} is in
## seconds since 1 January 1970 UTC, @code{status} and @code{bytes} are numbers.
## @code{skipped} is the number of lines that are not in this format.
##
## @example
## @group
## visits = weblog_read ("access.log");
## [pages, hits] = weblog_top (visits.path, 10)
## [most, start] = weblog_peak (visits.time, 60);
## weblog_workers (most / 60, 0.8)
## @end group
## @end example
## @seealso{weblog_top, weblog_peak, weblog_plot}
## @end deftypefn

function visits = weblog_read (file)
  if (nargin != 1)
    print_usage ();
  elseif (! ischar (file))
    error ("weblog_read: FILE must be the name of a file");
  endif
  [fid, msg] = fopen (file, "rb");
  if (fid < 0)
    error ("weblog_read: cannot open %s: %s", file, msg);
  endif
  text = fread (fid, Inf, "uint8=>uint8").';
  fclose (fid);

  text(text == 13) = [];
  text(text < 32 & text != 10) = 32;
  text(text > 126) = 63;            # servers write such bytes as \xHH
  lines = strsplit (char (text), "\n").';
  lines(cellfun (@isempty, lines)) = [];

  form = ['^(?<address>\S+) \S+ (?<user>.*?) \[(?<time>[^\]]+)\] ', ...
          '"(?<request>(?:[^"\\]|\\.)*)" (?<status>\d{3}) (?<bytes>\d+|-)', ...
          '(?: "(?<referer>(?:[^"\\]|\\.)*)" "(?<agent>(?:[^"\\]|\\.)*)")?'];
  names = regexp (lines, form, "names", "once");
  good = cellfun (@(s) isstruct (s) && numel (s) == 1 ...
                       && isfield (s, "address") && ! isempty (s.address), names);
  names = names(good);
  get = @(field) cellfun (@(s) one_text (s, field), names, "UniformOutput", false);

  visits = struct ();
  visits.address = get ("address");
  visits.user = no_dash (get ("user"));
  visits.time = weblog_seconds (get ("time"));
  request = get ("request");
  ## Method and path stand before the first and the last space of the request
  cut = regexp (request, '^(\S+) (.*) (\S+)$', "tokens", "once");
  plain = ! cellfun (@isempty, cut);
  method = repmat ({""}, size (request));
  target = request;
  method(plain) = cellfun (@(c) c{1}, cut(plain), "UniformOutput", false);
  target(plain) = cellfun (@(c) c{2}, cut(plain), "UniformOutput", false);
  visits.method = method;
  visits.path = regexprep (target, '\?.*$', "");
  asked = ! cellfun (@isempty, strfind (target, "?"));
  query = repmat ({""}, size (target));
  query(asked) = regexprep (target(asked), '^[^?]*\?', "");
  visits.query = query;
  visits.status = str2double (get ("status"));
  sent = str2double (get ("bytes"));
  sent(isnan (sent)) = 0;           # "-" is an answer without a body
  visits.bytes = sent;
  visits.referer = no_dash (get ("referer"));
  visits.agent = no_dash (get ("agent"));

  bad = isnan (visits.time);
  if (any (bad))
    for field = fieldnames (visits).'
      visits.(field{1})(bad) = [];
    endfor
  endif
  visits.skipped = sum (! good) + sum (bad);
endfunction

function text = one_text (s, field)
  text = s.(field);
  if (iscell (text))
    text = [text{:}];
  endif
  if (isempty (text))
    text = "";
  endif
endfunction

function column = no_dash (column)
  column(strcmp (column, "-")) = {""};
endfunction

%!function name = sample (varargin)
%!  name = tempname ();
%!  fid = fopen (name, "wb");
%!  fputs (fid, strjoin (varargin, "\n"));
%!  fclose (fid);
%!endfunction
%!shared line
%! line = '192.0.2.7 - - [26/Dec/2026:08:47:01 +0200] "GET /shop/shoes?size=42 HTTP/2" 200 5120 "https://example.com/" "Mozilla/5.0 (X11)"';
%!test
%! name = sample (line, "");
%! v = weblog_read (name); unlink (name);
%! assert (v.address, {"192.0.2.7"});
%! assert (v.method, {"GET"});
%! assert (v.path, {"/shop/shoes"});
%! assert (v.query, {"size=42"});
%! assert (v.status, 200);
%! assert (v.bytes, 5120);
%! assert (v.referer, {"https://example.com/"});
%! assert (v.agent, {"Mozilla/5.0 (X11)"});
%! assert (v.user, {""});
%! assert (v.time, (datenum (2026, 12, 26, 6, 47, 1) - datenum (1970, 1, 1)) * 86400, 0.01);
%! assert (v.skipped, 0);
%!test # the Common Log Format has neither referer nor agent
%! name = sample ('198.51.100.4 - sara [01/Mar/2024:00:00:00 +0000] "HEAD / HTTP/1.1" 304 -', "nonsense", line);
%! v = weblog_read (name); unlink (name);
%! assert (v.user, {"sara"; ""});
%! assert (v.agent{1}, "");
%! assert (v.bytes, [0; 5120]);
%! assert (v.skipped, 1);
%!test # a quotation mark inside a part, a request that is none, and a wrong month
%! name = sample ('203.0.113.9 - - [26/Dec/2026:08:47:01 +0000] "GET /a HTTP/1.1" 404 10 "-" "say \"hi\" now"', ...
%!                '203.0.113.9 - - [26/Dec/2026:08:47:02 +0000] "\x16\x03" 400 0 "-" "-"', ...
%!                '203.0.113.9 - - [26/Foo/2026:08:47:02 +0000] "GET / HTTP/1.1" 200 0 "-" "-"');
%! v = weblog_read (name); unlink (name);
%! assert (v.agent, {'say \"hi\" now'; ""});
%! assert (v.method, {"GET"; ""});
%! assert (v.path{2}, '\x16\x03');
%! assert (v.skipped, 1);
%!test
%! name = sample ("");
%! v = weblog_read (name); unlink (name);
%! assert (isempty (v.time) && v.skipped == 0);
%!error weblog_read ()
%!error <cannot open> weblog_read ("no-such-file.log")
