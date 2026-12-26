function text = %weblog_date(seconds)
    // 0 -> 1970-01-01 00:00
    v = datevec(datenum(1970, 1, 1) + (seconds + 0.001) / 86400);
    text = msprintf("%04d-%02d-%02d %02d:%02d", v(:, 1:5));
endfunction
