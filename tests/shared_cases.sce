// 2,100 cases whose answers come from the PostgreSQL extension with the same rules
// (https://github.com/arabybot/pg-arabic): --> exec tests/shared_cases.sce
function shared_cases()
    rows = mgetl(get_absolute_file_path("shared_cases.sce") + "cases.tsv");
    cases = emptystr(size(rows, 1), 4);
    for i = 1:size(rows, 1)
        cases(i, :) = strsplit(rows(i), ascii(9))';
    end
    function check(what, got)
        k = cases(:, 1) == what;
        wrong = find(got <> cases(k, 4));
        mprintf("%s: %d cases, %d wrong\n", what, sum(k), size(wrong, "*"));
        if ~isempty(wrong) then
            written = cases(k, 2);
            disp([written(wrong), got(wrong), cases(k, 4)(wrong)](1:min(5, size(wrong, "*")), :));
            error(what);
        end
    endfunction
    of = cases(:, 1) == "normalize";
    check("normalize", arabic_normalize(cases(of, 2)));
    for i = find(of) // every word of the normalized text is found in the original
        for word = tokens(cases(i, 4), " ")'
            found = arabic_find(cases(i, 2), word);
            assert_checktrue(~isempty(found));
            assert_checktrue(and(arabic_contains(found, word)));
        end
    end
    check("strip", arabic_strip_marks(cases(cases(:, 1) == "strip", 2)));
    check("ascii", arabic_digits(cases(cases(:, 1) == "ascii", 2)));
    check("arabic", arabic_digits(cases(cases(:, 1) == "arabic", 2), "arabic"));
    of = cases(:, 1) == "phone";
    [e164, country, kind] = arab_phone(cases(of, 2), cases(of, 3));
    check("phone", stripblanks(country + " " + e164 + " " + kind));
endfunction

shared_cases();
clear shared_cases;
