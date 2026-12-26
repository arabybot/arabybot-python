// <-- CLI SHELL MODE -->
// <-- NO CHECK REF -->

// requests a second, seconds for one, share that may wait -> workers, share that waits, mean delay.
// The answers come from the formula with factorials.
known = [10, 1, 0.2, 14, 0.1741319336, 0.0435329834
    20, 0.3, 0.01, 13, 0.0096472827, 0.0004134550
    50, 0.12, 0.05, 11, 0.0492219743, 0.0011813274
    2, 0.25, 0.01, 4, 0.0018050542, 0.0001289324
    100, 1, 0.1, 115, 0.0954410211, 0.0063627347];
for k = known'
    [workers, waits, delay] = weblog_workers(k(1), k(2), k(3));
    assert_checkequal(workers, k(4));
    assert_checkalmostequal(waits, k(5), 1e-7);
    assert_checkalmostequal(delay, k(6), 1e-6);
end
assert_checkequal(weblog_workers(2, 0.25), 4);
assert_checkequal(weblog_workers(0, 1), 0);
workers = weblog_workers(5000, 1); // a sum of factorials would overflow here
assert_checktrue(workers > 5000 & workers < 5400);
assert_checktrue(execstr("weblog_workers(1, 1, 0)", "errcatch") <> 0);
