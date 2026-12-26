## -*- texinfo -*-
## @deftypefn {} {@var{answer} =} weblog_is_bot (@var{agent})
## Whether the program that asked says that it is a robot, a monitor or a
## script.  @var{agent} is a string or a cell array of strings.
##
## A robot that calls itself a browser is not found.
## @seealso{weblog_read}
## @end deftypefn

function answer = weblog_is_bot (agent)
  if (nargin != 1)
    print_usage ();
  endif
  if (ischar (agent))
    agent = {agent};
  endif
  pattern = ['bot\b|bot[/_-]|crawl|spider|slurp|mediapartners|facebookexternalhit|', ...
             'facebookcatalog|headlesschrome|lighthouse|monitor|uptime|curl/|wget/|', ...
             'python-|java/|go-http-client|okhttp|axios/|node-fetch|libwww|scrapy|', ...
             'feedfetcher|validator'];
  answer = ! cellfun (@isempty, regexpi (agent, pattern, "once"));
endfunction

%!assert (weblog_is_bot ({"Mozilla/5.0 (compatible; Googlebot/2.1)", "Mozilla/5.0 (Windows NT 10.0) Firefox/140.0", "curl/8.5"}), [true, false, true])
%!assert (weblog_is_bot (""), false)
%!error weblog_is_bot ()
