## 26/Dec/2026:08:47:01 +0200 as seconds since 1 January 1970 UTC, NaN for anything else
function seconds = weblog_seconds (written)
  seconds = NaN (numel (written), 1);
  form = '^(\d\d)/(\w{3})/(\d{4}):(\d\d):(\d\d):(\d\d) ([+-])(\d\d)(\d\d)$';
  found = regexp (written, form, "tokens", "once");
  good = ! cellfun (@isempty, found);
  if (! any (good))
    return;
  endif
  found = cellfun (@(c) c(:).', found(good), "UniformOutput", false);
  found = vertcat (found{:});
  names = {"Jan", "Feb", "Mar", "Apr", "May", "Jun", ...
           "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"};
  [known, month] = ismember (found(:,2), names);
  n = str2double (found(:,[1, 3, 4, 5, 6, 8, 9]));
  days = NaN (rows (n), 1);
  days(known) = datenum (n(known,2), month(known), n(known,1)) - datenum (1970, 1, 1);
  zone = (n(:,6) * 3600 + n(:,7) * 60) .* (1 - 2 * strcmp (found(:,7), "-"));
  seconds(good) = days * 86400 + n(:,3) * 3600 + n(:,4) * 60 + n(:,5) - zone;
endfunction
