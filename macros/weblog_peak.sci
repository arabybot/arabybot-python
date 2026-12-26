function [most, start] = weblog_peak(time, width)
    // The largest number of requests in any `width` seconds, and the second at which they begin
    if argn(2) < 2 then
        width = 60;
    end
    most = 0;
    start = [];
    if isempty(time) then
        return
    end
    [second, n] = weblog_top(floor(time(:)));
    [second, k] = gsort(second, "g", "i");
    before = [0; cumsum(n(k))];
    // For each second, the last one that is less than `width` later
    last = dsearch(second + width - 0.5, [second; %inf]);
    [most, k] = max(before(last + 1) - before(1:$ - 1));
    start = second(k);
endfunction
