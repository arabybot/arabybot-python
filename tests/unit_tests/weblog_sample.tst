// <-- CLI SHELL MODE -->
// <-- NO CHECK REF -->

// The file of the demo. The answers come from another program.
path = "";
if isdef("weblog_root") then
    path = weblog_root;
elseif isfile("demos/access.log") then
    path = pwd();
end
if path <> "" then
    visits = weblog_read(fullfile(path, "demos", "access.log"));
    assert_checkequal(size(visits.time, 1), 1744);
    assert_checkequal(visits.skipped, 0);
    assert_checkequal([min(visits.time), max(visits.time), sum(visits.bytes)], [1798128061, 1798214359, 56439837]);
    [paths, hits] = weblog_top(visits.path, 4);
    assert_checkequal(paths, ["/shop/"; "/"; "/assets/site.css"; "/images/logo.svg"]);
    assert_checkequal(hits, [554; 221; 114; 108]);
    [status, hits] = weblog_top(visits.status);
    assert_checkequal([status, hits], [200, 1427; 304, 202; 503, 89; 301, 18; 404, 8]);
    [most, start] = weblog_peak(visits.time, 60);
    assert_checkequal([most, start], [35, 1798198689]);
    assert_checkequal(sum(weblog_is_bot(visits.agent)), 492);
    assert_checkequal(size(unique(visits.address), 1), 511);
end

assert_checkequal(weblog_is_bot(["Mozilla/5.0 (compatible; Googlebot/2.1)", "curl/8.5"; "Mozilla/5.0 (Windows NT 10.0) Chrome/143.0", ""]), [%T %T; %F %F]);
assert_checkequal(weblog_is_bot([]), []);
assert_checkequal(weblog_mask(["192.0.2.77"; "2001:db8:1:2::9"; "2001:db8::1"; "::1"; ""]), ["192.0.2.0"; "2001:db8:1::"; "2001:db8::"; "::"; ""]);
assert_checkequal(weblog_mask([]), []);
