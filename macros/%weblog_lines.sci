function [text, number, skipped] = %weblog_lines(bytes)
    // Splits whole lines, given as one row of bytes. A loop over the lines would take minutes for a large file, so the
    // places of the signs between the parts are found for all lines at once.
    //   text: address, user, method, path, query, referer, agent
    //   number: time, status, size of the answer
    text = [];
    number = [];
    skipped = 0;
    bytes = bytes(bytes <> 13);
    if isempty(bytes) then
        return
    end
    bytes(bytes < 32 & bytes <> 10) = 32;
    bytes(bytes > 126) = 63; // servers write such bytes as \xHH; a raw one is no valid text
    ends = find(bytes == 10);
    rows = size(ends, "*");
    before = [10, bytes(1:$ - 1)];
    row = cumsum(bool2s(before == 10));

    // address user [time] "request" status size "referer" "agent"
    k = find(bytes == 32);
    space = %weblog_first(k, row(k), rows);
    k = find(bytes == 91);
    k = k(k > space(row(k)) & space(row(k)) > 0);
    opens = %weblog_first(k, row(k), rows);
    k = find(bytes == 93);
    k = k(k > opens(row(k)) & opens(row(k)) > 0);
    closes = %weblog_first(k, row(k), rows);

    k = find(bytes == 34);
    k = k(k > closes(row(k)) & closes(row(k)) > 0);
    // \" is a quotation mark inside a part, \\" is a backslash and the end of the part
    if ~isempty(k) then
        real_mark = ones(k) == 1;
        for i = find(bytes(max(k - 1, 1)) == 92)
            n = 1;
            while bytes(k(i) - n - 1) == 92
                n = n + 1;
            end
            real_mark(i) = modulo(n, 2) == 0;
        end
        k = k(real_mark);
    end
    quote = zeros(6, rows);
    if ~isempty(k) then
        r = row(k);
        new = r <> [0, r(1:$ - 1)];
        begins = find(new);
        nth = (1:size(k, "*")) - begins(cumsum(bool2s(new))) + 1;
        few = nth <= 6;
        quote(nth(few) + (r(few) - 1) * 6) = k(few);
    end

    good = quote(2, :) > 0;
    empty_line = ends == [0, ends(1:$ - 1)] + 1;
    skipped = sum(~good & ~empty_line);
    if ~or(good) then
        return
    end

    // Method and path stand before the first and the last space of the request
    k = find(bytes == 32);
    r = row(k);
    k = k(k > quote(1, r) & k < quote(2, r));
    r = row(k);
    word = %weblog_first(k, r, rows);
    tail = zeros(1, rows);
    if ~isempty(k) then
        final = r <> [r(2:$), 0];
        tail(r(final)) = k(final);
    end
    plain = word > 0 & tail > word;
    long = quote(6, :) > 0;

    text = emptystr(rows, 7);
    number = zeros(rows, 3);
    starts = [0, ends(1:$ - 1)] + 1;
    for kind = 1:4
        select kind
        case 1 then
            these = find(good & long & plain);
        case 2 then
            these = find(good & long & ~plain);
        case 3 then
            these = find(good & ~long & plain);
        case 4 then
            these = find(good & ~long & ~plain);
        end
        if isempty(these) then
            continue
        end
        cuts = [space; opens; closes; quote(1, :)];
        if modulo(kind, 2) == 1 then
            cuts = [cuts; word; tail];
        end
        cuts = [cuts; quote(2, :)];
        if kind <= 2 then
            cuts = [cuts; quote(3:6, :)];
        end
        cuts = [cuts(:, these); ends(these)];
        mine = zeros(1, rows);
        mine(these) = 1;
        copy = bytes;
        copy(cuts(:)') = 30;
        part_of = strsplit(ascii(copy(mine(row) == 1)), ascii(30));
        n = size(cuts, 1);
        part_of = matrix(part_of(1:n * size(these, "*")), n, -1)';

        text(these, 1) = part_of(:, 1);
        text(these, 2) = stripblanks(strsubst(part_of(:, 2), "/^\s*\S+\s+/", "", "r"));
        number(these, 1) = %weblog_time(part_of(:, 3));
        if modulo(kind, 2) == 1 then
            text(these, 3) = part_of(:, 5);
            request = part_of(:, 6);
            n = 8;
        else
            request = part_of(:, 5);
            n = 6;
        end
        text(these, 4) = strsubst(request, "/\?.*$/", "", "r");
        asked = grep(request, "?");
        if ~isempty(asked) then
            text(these(asked), 5) = strsubst(request(asked), "/^[^?]*\?/", "", "r");
        end
        [status, more] = strtod(part_of(:, n));
        number(these, 2) = status;
        sent = strtod(more);
        sent(isnan(sent)) = 0; // "-" is an answer without a body
        number(these, 3) = sent;
        if kind <= 2 then
            text(these, 6) = part_of(:, n + 1);
            text(these, 7) = part_of(:, n + 3);
        end
    end
    readable = good' & ~isnan(number(:, 1)) & ~isnan(number(:, 2));
    skipped = skipped + sum(good' & ~readable);
    text = text(readable, :);
    number = number(readable, :);
    text(text == "-") = "";
endfunction
