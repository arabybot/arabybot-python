## The UTF-8 text of a row of Unicode numbers
function text = arab_string (codes)
  if (isempty (codes))
    text = "";
    return;
  endif
  codes = codes(:).';
  bytes = -ones (4, numel (codes));
  k = codes < 128;
  bytes(1,k) = codes(k);
  k = codes >= 128 & codes < 2048;
  bytes(1,k) = 192 + floor (codes(k) / 64);
  bytes(2,k) = 128 + mod (codes(k), 64);
  k = codes >= 2048 & codes < 65536;
  bytes(1,k) = 224 + floor (codes(k) / 4096);
  bytes(2,k) = 128 + mod (floor (codes(k) / 64), 64);
  bytes(3,k) = 128 + mod (codes(k), 64);
  k = codes >= 65536;
  bytes(1,k) = 240 + floor (codes(k) / 262144);
  bytes(2,k) = 128 + mod (floor (codes(k) / 4096), 64);
  bytes(3,k) = 128 + mod (floor (codes(k) / 64), 64);
  bytes(4,k) = 128 + mod (codes(k), 64);
  bytes = bytes(:).';
  text = char (bytes(bytes >= 0));
endfunction
