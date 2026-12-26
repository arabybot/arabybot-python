function [e164, kind] = %arab_in_plan(tries, plan)
    // The first of these numbers that the plan has. A mobile number goes before any other.
    e164 = "";
    kind = "";
    for number = tries
        if ~isempty(regexp(number, plan(6))) then
            e164 = "+" + plan(3) + number;
            kind = "mobile";
            if ~isempty(regexp(number, plan(7))) then
                kind = "either";
            end
            return
        end
    end
    for number = tries
        if ~isempty(regexp(number, plan(7))) then
            e164 = "+" + plan(3) + number;
            kind = "other";
            return
        end
    end
endfunction
