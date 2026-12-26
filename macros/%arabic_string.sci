function text = %arabic_string(codes)
    // The text with these Unicode numbers
    text = "";
    if isempty(codes) then
        return
    end
    codes = matrix(codes, 1, -1);
    bytes = -ones(4, size(codes, "*")); // UTF-8, one column for each character
    k = find(codes < 128);
    if ~isempty(k) then
        bytes(1, k) = codes(k);
    end
    k = find(codes >= 128 & codes < 2048);
    if ~isempty(k) then
        bytes(1, k) = 192 + floor(codes(k) / 64);
        bytes(2, k) = 128 + modulo(codes(k), 64);
    end
    k = find(codes >= 2048 & codes < 65536);
    if ~isempty(k) then
        bytes(1, k) = 224 + floor(codes(k) / 4096);
        bytes(2, k) = 128 + modulo(floor(codes(k) / 64), 64);
        bytes(3, k) = 128 + modulo(codes(k), 64);
    end
    k = find(codes >= 65536);
    if ~isempty(k) then
        bytes(1, k) = 240 + floor(codes(k) / 262144);
        bytes(2, k) = 128 + modulo(floor(codes(k) / 4096), 64);
        bytes(3, k) = 128 + modulo(floor(codes(k) / 64), 64);
        bytes(4, k) = 128 + modulo(codes(k), 64);
    end
    bytes = matrix(bytes, 1, -1);
    text = ascii(bytes(bytes >= 0));
endfunction
