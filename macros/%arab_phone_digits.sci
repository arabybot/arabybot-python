function [digits, international] = %arab_phone_digits(written)
    // The digits of what was written, and whether a + stands before them. "" when it is no number, or more than one.
    digits = "";
    international = %F;
    codes = %arabic_codes(written);
    if isempty(codes) | or(codes > 65535) then
        return
    end
    table = %arabic_table("digits", %F);
    table(%arabic_spaces() + 1) = 32;
    table(11) = 10;
    table([1643, 1644] + 1) = 95;
    table([8208:8213, 8722] + 1) = 126; // a long dash is allowed, but it does not stand between two numbers
    table(%arabic_invisible() + 1) = -1;
    codes = table(codes + 1);
    codes = codes(codes >= 0);
    seen = find(codes <> 32 & codes <> 10);
    if isempty(seen) | or(codes > 126) then
        return
    end
    line = ascii(codes(seen(1):seen($)));
    for prefix = ["tel:", "whatsapp:", "sms:"]
        if convstr(part(line, 1:length(prefix)), "l") == prefix then
            line = stripblanks(part(line, length(prefix) + 1:length(line)));
        end
    end
    codes = ascii(line);
    allowed = zeros(1, 127) == 1;
    allowed([10, ascii("0123456789 ().+~/\,;|-")]) = %T;
    if isempty(codes) | ~and(allowed(codes)) then
        return
    end

    // Two numbers in one cell: which of them is meant?
    digit = codes >= 48 & codes <= 57;
    between = strindex(line, " - ") + 1;
    cut = codes == 47 | codes == 92 | codes == 44 | codes == 59 | codes == 124 | codes == 10; // / \ , ; | and line end
    if ~isempty(between) then
        cut(between) = %T;
    end
    piece = cumsum([0, bool2s(cut(1:$ - 1))]) + 1;
    if ~or(digit) | sum(members(1:piece($), piece(digit)) > 6) > 1 then
        return
    end
    n = sum(digit);
    if n < 4 | n > 18 then
        return
    end
    digits = ascii(codes(digit));
    start = find(codes <> 32 & codes <> 40);
    international = codes(start(1)) == 43;
endfunction
