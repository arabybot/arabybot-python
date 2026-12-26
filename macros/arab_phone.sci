function [e164, country, kind] = arab_phone(written, home)
    // Reads phone numbers of the Arab countries as people write them
    if argn(2) < 2 then
        home = "";
    end
    if isempty(written) then
        e164 = [];
        country = [];
        kind = [];
        return
    end
    if type(written) <> 10 then
        error(msprintf(gettext("%s: Wrong type for input argument #%d: string expected.\n"), "arab_phone", 1));
    end
    e164 = emptystr(written);
    country = e164;
    kind = e164;
    if size(home, "*") == 1 then
        home = e164 + home;
    end
    if or(size(home) <> size(written)) then
        error(msprintf(gettext("%s: Wrong size for input argument #%d: Must be of the same dimensions of #%d.\n"), ..
            "arab_phone", 2, 1));
    end
    home = convstr(home, "u");
    plans = %arab_plans();
    for i = 1:size(written, "*")
        [digits, international] = %arab_phone_digits(written(i));
        if digits == "" then
            continue
        end
        if ~international then
            k = find(plans(:, 1) == home(i));
            if ~isempty(k) then
                // As the number is dialled inside the country, or with the code of the country but without +
                plan = plans(k, :);
                tries = %arab_national(digits, plan);
                n = length(plan(3));
                if part(digits, 1:n) == plan(3) then
                    tries = [tries, %arab_national(part(digits, n + 1:length(digits)), plan)];
                end
                [e164(i), kind(i)] = %arab_in_plan(tries, plan);
                if e164(i) <> "" then
                    country(i) = plan(1);
                    continue
                end
            end
            if part(digits, 1:2) <> "00" then
                continue
            end
            digits = part(digits, 3:length(digits));
        end
        k = find(plans(:, 3) == part(digits, 1:2) | plans(:, 3) == part(digits, 1:3));
        if ~isempty(k) then
            plan = plans(k(1), :);
            [e164(i), kind(i)] = ..
                %arab_in_plan(%arab_national(part(digits, length(plan(3)) + 1:length(digits)), plan), plan);
            if e164(i) <> "" then
                country(i) = plan(1);
            end
        end
    end
endfunction
