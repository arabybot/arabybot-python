function [values, hits, total] = weblog_top(column, n, weight)
    // The most frequent values of a column, with their numbers and the sum of another column for each
    if argn(2) < 2 then
        n = %inf;
    end
    if argn(2) < 3 then
        weight = ones(size(column, "*"), 1);
    end
    values = [];
    hits = [];
    total = [];
    if isempty(column) then
        return
    end
    if size(weight, "*") <> size(column, "*") then
        error(msprintf(gettext("%s: Wrong size for input argument #%d: Must be of the same dimensions of #%d.\n"), ..
            "weblog_top", 3, 1));
    end
    [sorted, k] = gsort(column(:), "g", "i");
    first = find([%T; sorted(2:$) <> sorted(1:$ - 1)])';
    values = sorted(first);
    hits = diff([first; size(sorted, 1) + 1]);
    sums = [0; cumsum(weight(k)(:))];
    total = sums(first + hits) - sums(first);
    [hits, k] = gsort(hits, "g", "d");
    k = k(1:min(n, size(k, "*")));
    values = values(k);
    hits = hits(1:size(k, "*"));
    total = total(k);
endfunction
