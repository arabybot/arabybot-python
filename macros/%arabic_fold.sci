function [codes, origin] = %arabic_fold(codes, keep_teh_marbuta)
    // One spelling of a text, as Unicode numbers, and for each of them the number of the character it came from.
    // Several texts can come at once, with the sign 30 after each.
    origin = 1:size(codes, "*");
    if isempty(codes) then
        return
    end

    // One joined shape can stand for several letters, or for none
    shape = codes >= 64336 & codes <= 65023 | codes >= 65136 & codes <= 65276;
    if or(shape) then
        count = ones(codes);
        letters = zeros(1, 18);
        row = zeros(codes);
        for code = unique(codes(shape))
            stands_for = %arabic_shapes(code);
            n = size(stands_for, "*");
            at = codes == code;
            count(at) = n;
            if n > 0 then
                letters($ + 1, 1:n) = stands_for;
                row(at) = size(letters, 1);
            end
        end
        origin = origin(count > 0);
        codes = codes(origin);
        row = row(origin);
        count = count(origin);
        if isempty(codes) then
            return
        end
        first = cumsum([1, count(1:$ - 1)]);
        from = zeros(1, sum(count));
        from(first) = 1;
        from = cumsum(from);
        place = (1:sum(count)) - first(from) + 1;
        row = row(from);
        codes = codes(from);
        origin = origin(from);
        k = find(row > 0);
        if ~isempty(k) then
            codes(k) = letters(row(k) + (place(k) - 1) * size(letters, 1));
        end
    end

    k = find(codes < 65536);
    table = %arabic_table("letters", keep_teh_marbuta);
    codes(k) = table(codes(k) + 1);
    stays = codes >= 0;
    codes = codes(stays);
    origin = origin(stays);
    if isempty(codes) then
        return
    end

    // Several spaces become one, and a text neither begins nor ends with one
    before = [32, codes(1:$ - 1)];
    stays = ~(codes == 32 & (before == 32 | before == 30));
    codes = codes(stays);
    origin = origin(stays);
    if isempty(codes) then
        return
    end
    after = [codes(2:$), 30];
    stays = ~(codes == 32 & after == 30);
    codes = codes(stays);
    origin = origin(stays);
endfunction
