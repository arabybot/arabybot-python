function written = arabic_digits(text, digits)
    // Writes the numbers in a text with other digits: "ascii" (0-9), "arabic" or "persian"
    if argn(2) < 2 then
        digits = "ascii";
    end
    if and(digits <> ["ascii", "arabic", "persian"]) then
        error(msprintf(gettext("%s: Wrong value for input argument #%d: Must be in the set {%s}.\n"), ..
            "arabic_digits", 2, """ascii"", ""arabic"", ""persian"""));
    end
    if digits == "ascii" then
        digits = "digits";
    end
    written = %arabic_each(text, digits, %F);
endfunction
