## One spelling for the letters of a row of Unicode numbers
function codes = arab_fold (codes, keep_teh_marbuta)
  gone = [arab_marks(), 173, 1564, 8203:8207, 8234:8238, 8288:8297, 65279];
  codes = codes(! ismember (codes, gone));
  ## alef with hamza, madda or wasla; alef maqsura and Persian yeh; Persian
  ## kaf; waw and yeh with hamza stay, because they are letters of their own
  from = [1570, 1571, 1573, 1649, 1609, 1740, 1705];
  to   = [1575, 1575, 1575, 1575, 1610, 1610, 1603];
  [found, at] = ismember (codes, from);
  codes(found) = to(at(found));
  if (! keep_teh_marbuta)
    codes(codes == 1577) = 1607;
  endif
  for zero = [1632, 1776]
    k = codes >= zero & codes <= zero + 9;
    codes(k) = codes(k) - zero + 48;
  endfor
  k = codes >= 65 & codes <= 90;
  codes(k) = codes(k) + 32;
  codes(ismember (codes, [9, 10, 13, 160, 8192:8202, 8239, 12288])) = 32;
  codes(codes == 32 & [32, codes(1:end-1)] == 32) = [];
  if (! isempty (codes) && codes(end) == 32)
    codes(end) = [];
  endif
endfunction
