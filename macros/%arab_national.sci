function number = %arab_national(digits, plan)
    // Takes the 0 dialled at home away: 0100 123 4567 -> 100 123 4567
    number = digits;
    if plan(4) == "0" & part(digits, 1) == "0" then
        without = part(digits, 2:length(digits));
        if isempty(regexp(digits, plan(5))) | ~isempty(regexp(without, plan(5))) then
            number = without;
        end
    end
endfunction
