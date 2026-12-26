function codes = %arabic_codes(text)
    // The Unicode number of every character of a text, in a row
    codes = [];
    bytes = ascii(text);
    if isempty(bytes) then
        return
    end
    bytes = matrix(bytes, 1, -1);
    first = find(bytes < 128 | bytes >= 192);
    count = diff([first, size(bytes, "*") + 1]);
    codes = bytes(first);
    k = find(count == 2);
    if ~isempty(k) then
        codes(k) = (codes(k) - 192) * 64 + bytes(first(k) + 1) - 128;
    end
    k = find(count == 3);
    if ~isempty(k) then
        codes(k) = (codes(k) - 224) * 4096 + (bytes(first(k) + 1) - 128) * 64 + bytes(first(k) + 2) - 128;
    end
    k = find(count == 4);
    if ~isempty(k) then
        codes(k) = (codes(k) - 240) * 262144 + (bytes(first(k) + 1) - 128) * 4096 + ..
            (bytes(first(k) + 2) - 128) * 64 + bytes(first(k) + 3) - 128;
    end
endfunction
