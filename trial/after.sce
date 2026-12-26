assert_checkequal(weblog_workers(2, 0.25), 4);
p = atomsGetLoadedPath("weblog"); log = weblog_read(fullfile(p, "demos", "access.log"));
assert_checkequal(size(log.time, 1), 1744); disp("installed package works");
