function codes = %arabic_change(codes, change, option)
    if change == "letters" then
        codes = %arabic_fold(codes, option);
        return
    end
    if isempty(codes) then
        return
    end
    table = %arabic_table(change, %F);
    k = find(codes < 65536);
    codes(k) = table(codes(k) + 1);
    codes = codes(codes >= 0);
endfunction
