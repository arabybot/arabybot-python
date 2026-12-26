function [start, hits] = weblog_rate(time, step)
    // The number of requests in every interval of `step` seconds, also in those without any
    if argn(2) < 2 then
        step = 3600;
    end
    start = [];
    hits = [];
    if isempty(time) then
        return
    end
    interval = floor(time(:) / step);
    first = min(interval);
    start = (first:max(interval))' * step;
    [value, n] = weblog_top(interval);
    hits = zeros(start);
    hits(value - first + 1) = n;
endfunction
