## -*- texinfo -*-
## @deftypefn {} {@var{masked} =} weblog_mask (@var{address})
## Hide the end of IP addresses before you share a log: the last number of
## IPv4, all but the first three groups of IPv6.
## @seealso{weblog_read}
## @end deftypefn

function masked = weblog_mask (address)
  if (nargin != 1)
    print_usage ();
  endif
  one = ischar (address);
  if (one)
    address = {address};
  endif
  masked = regexprep (address, '^(\d+\.\d+\.\d+)\.\d+$', "$1.0");
  six = find (! cellfun (@isempty, strfind (address, ":")));
  for k = six(:).'
    groups = strsplit (regexprep (address{k}, '::.*$', ""), ":");
    masked{k} = [strjoin(groups(1:min (3, end)), ":"), "::"];
  endfor
  if (one)
    masked = masked{1};
  endif
endfunction

%!assert (weblog_mask ({"192.0.2.77", "2001:db8:1:2::5"}), {"192.0.2.0", "2001:db8:1::"})
%!assert (weblog_mask ("2001:db8::5"), "2001:db8::")
%!error weblog_mask ()
