function result = %arabic_each(text, change, option)
    // Does the same to every text of a matrix. They go through in one piece, because a loop would be slow.
    if type(text) <> 10 then
        if isempty(text) then
            result = [];
            return
        end
        error(msprintf(gettext("%s: Wrong type for input argument #%d: string expected.\n"), "arabic_text", 1));
    end
    if size(text, "*") > 1 & isempty(grep(text, ascii(30))) then
        codes = %arabic_change(%arabic_codes(strcat(text(:) + ascii(30))), change, option);
        result = strsplit(%arabic_string(codes), ascii(30));
        result = matrix(result(1:size(text, "*")), size(text));
        return
    end
    result = text;
    for i = 1:size(text, "*")
        result(i) = %arabic_string(%arabic_change(%arabic_codes(text(i)), change, option));
    end
endfunction
