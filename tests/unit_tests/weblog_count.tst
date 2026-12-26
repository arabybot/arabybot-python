// <-- CLI SHELL MODE -->
// <-- NO CHECK REF -->

[values, hits, total] = weblog_top(["b"; "a"; "b"; "c"; "b"; "a"], 2, [1; 2; 3; 4; 5; 6]);
assert_checkequal(values, ["b"; "a"]);
assert_checkequal(hits, [3; 2]);
assert_checkequal(total, [9; 8]);
[values, hits] = weblog_top([404; 200; 200]);
assert_checkequal([values, hits], [200, 2; 404, 1]);
assert_checkequal(weblog_top([]), []);
[values, hits] = weblog_top("one");
assert_checkequal(list(values, hits), list("one", 1));
assert_checktrue(execstr("weblog_top([1;2], 1, 1)", "errcatch") <> 0);

[start, hits] = weblog_rate([10; 3; 70; 3700], 60);
assert_checkequal(size(start), [62 1]);
assert_checkequal(start([1 2 $]), [0; 60; 3660]);
assert_checkequal(hits([1 2 3 $]), [2; 1; 0; 1]);
assert_checkequal(sum(hits), 4);
assert_checkequal(weblog_rate([]), []);

[most, start] = weblog_peak([100; 101; 101; 109; 110; 300], 10);
assert_checkequal([most, start], [4, 100]);
assert_checkequal(weblog_peak([100; 101; 101; 109; 110; 300], 11), 5);
assert_checkequal(weblog_peak([5; 5; 5], 1), 3);
assert_checkequal(weblog_peak([]), 0);
// The same as counting one by one
rand("seed", 1);
time = gsort(floor(rand(400, 1) * 1000), "g", "i");
most = 0;
for t = time'
    most = max(most, sum(time >= t & time < t + 30));
end
assert_checkequal(weblog_peak(time(grand(1, "prm", (1:400)')), 30), most);
