function first = %weblog_first(place, row, rows)
    // The first of these places in every row, 0 for a row without one. The places come from left to right.
    first = zeros(1, rows);
    if ~isempty(place) then
        new = row <> [0, row(1:$ - 1)];
        first(row(new)) = place(new);
    end
endfunction
