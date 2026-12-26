assert_checkequal(weblog_workers(2, 0.25), 4);
p = atomsGetLoadedPath("weblog"); visits = weblog_read(fullfile(p, "demos", "access.log"));
assert_checkequal(size(visits.time, 1), 1744); disp("installed package works");
