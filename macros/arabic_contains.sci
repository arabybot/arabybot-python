function answer = arabic_contains(text, word, keep_teh_marbuta)
    // Whether a word stands in each text, whatever the spelling of either
    if argn(2) < 3 then
        keep_teh_marbuta = %F;
    end
    if isempty(text) then
        answer = [];
        return
    end
    word = arabic_normalize(word, keep_teh_marbuta);
    if word == "" then
        answer = text <> text;
    else
        answer = strstr(arabic_normalize(text, keep_teh_marbuta), word) <> "";
    end
endfunction
