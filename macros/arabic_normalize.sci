function normalized = arabic_normalize(text, keep_teh_marbuta)
    // One spelling of a text, for comparing, grouping and joining
    if argn(2) < 2 then
        keep_teh_marbuta = %F;
    end
    normalized = %arabic_each(text, "letters", keep_teh_marbuta);
endfunction
