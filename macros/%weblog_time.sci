function seconds = %weblog_time(written)
    // 26/Dec/2026:08:47:01 +0200 as seconds since 1 January 1970, UTC. Nan for anything else.
    months = ["Jan" "Feb" "Mar" "Apr" "May" "Jun" "Jul" "Aug" "Sep" "Oct" "Nov" "Dec"];
    month = %nan * ones(size(written, 1), size(written, 2));
    name = part(written, 4:6);
    for i = 1:12
        month(name == months(i)) = i;
    end
    day = strtod(part(written, 1:2));
    year = strtod(part(written, 8:11));
    clock = strtod(part(written, 13:14)) * 3600 + strtod(part(written, 16:17)) * 60 + strtod(part(written, 19:20));
    zone = strtod(part(written, 23:24)) * 3600 + strtod(part(written, 25:26)) * 60;
    zone(isnan(zone)) = 0;
    west = part(written, 22) == "-";
    zone(west) = -zone(west);

    // Days since 1 January 1970, with years that begin in March so that 29 February is the last day
    early = month <= 2;
    year(early) = year(early) - 1;
    from_march = modulo(month + 9, 12);
    days = 365 * year + floor(year / 4) - floor(year / 100) + floor(year / 400) + ..
        floor((153 * from_march + 2) / 5) + day - 1 - 719468;
    seconds = days * 86400 + clock - zone;
endfunction
