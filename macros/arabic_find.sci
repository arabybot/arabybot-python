function [found, place] = arabic_find(text, word, keep_teh_marbuta)
    // Every place of a word in one text, as it is written there, and the number of its first character
    if argn(2) < 3 then
        keep_teh_marbuta = %F;
    end
    found = [];
    place = [];
    wanted = %arabic_fold(%arabic_codes(word), keep_teh_marbuta);
    codes = %arabic_codes(text);
    [folded, origin] = %arabic_fold(codes, keep_teh_marbuta);
    n = size(wanted, "*");
    if n == 0 | size(folded, "*") < n then
        return
    end
    hits = find(folded(1:$ - n + 1) == wanted(1));
    for i = 2:n
        if isempty(hits) then
            return
        end
        hits = hits(folded(hits + i - 1) == wanted(i));
    end
    marks = %arabic_marks();
    next = 1; // in the folded text
    last = 0; // in the text itself
    for hit = hits
        first = origin(hit);
        // One character can hold several letters (U+FDF2 is "Allah"), so two hits can share it: the second is dropped
        if hit < next | first <= last then
            continue
        end
        next = hit + n;
        last = origin(next - 1);
        // The vowel signs after the last letter belong to the word
        while last < size(codes, "*") & or(codes(last + 1) == marks)
            last = last + 1;
        end
        found($ + 1, 1) = %arabic_string(codes(first:last));
        place($ + 1, 1) = first;
    end
endfunction
