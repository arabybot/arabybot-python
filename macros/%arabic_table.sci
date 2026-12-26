function table = %arabic_table(what, keep_teh_marbuta)
    // What each character becomes: table(code + 1) for the codes 0 to 65535, -1 for one that goes away.
    // what: "marks", "digits", "letters", "arabic" or "persian"
    table = 0:65535;
    select what
    case "arabic" then
        table(49:58) = 1632:1641;
    case "persian" then
        table(49:58) = 1776:1785;
    case "marks" then
        table(%arabic_marks() + 1) = -1;
    else
        table([1632:1641, 1776:1785, 65296:65305] + 1) = [48:57, 48:57, 48:57]; // Arabic, Persian and wide digits
        table([1643, 1644] + 1) = [46, 44]; // the point and the comma of Arabic numbers
    end
    if what == "letters" then
        table([1570, 1571, 1573, 1649] + 1) = 1575; // alef with madda, hamza or wasla
        table([1609, 1740, 1744, 1574] + 1) = 1610; // alef maksura, Persian yeh, yeh with two dots or hamza
        table(1572 + 1) = 1608; // waw with hamza
        table(1705 + 1) = 1603; // Persian kaf
        table([1726, 1729, 1749] + 1) = 1607; // Urdu hehs, Kurdish ae
        if ~keep_teh_marbuta then
            table(1577 + 1) = 1607;
        end
        table(%arabic_spaces() + 1) = 32;
        table([%arabic_marks(), %arabic_invisible()] + 1) = -1;
    end
endfunction
