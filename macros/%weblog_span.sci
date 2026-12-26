function text = %weblog_span(seconds)
    // 600 -> 10 minutes
    units = ["day", "hour", "minute", "second"];
    long = [86400, 3600, 60, 1];
    k = min(find(modulo(seconds, long) == 0));
    n = seconds / long(k);
    if n == 1 then
        text = units(k);
    else
        text = msprintf("%g %ss", n, units(k));
    end
endfunction
