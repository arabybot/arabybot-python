## The Unicode number of every character of a UTF-8 text, in a row
function codes = arab_codes (text)
  bytes = double (text(:).');
  codes = [];
  if (isempty (bytes))
    return;
  endif
  first = find (bytes < 128 | bytes >= 192);
  count = diff ([first, numel(bytes) + 1]);
  codes = bytes(first);
  k = find (count == 2);
  codes(k) = (codes(k) - 192) * 64 + bytes(first(k) + 1) - 128;
  k = find (count == 3);
  codes(k) = (codes(k) - 224) * 4096 + (bytes(first(k) + 1) - 128) * 64 ...
             + bytes(first(k) + 2) - 128;
  k = find (count == 4);
  codes(k) = (codes(k) - 240) * 262144 + (bytes(first(k) + 1) - 128) * 4096 ...
             + (bytes(first(k) + 2) - 128) * 64 + bytes(first(k) + 3) - 128;
endfunction
