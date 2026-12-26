// <-- CLI SHELL MODE -->
// <-- NO CHECK REF -->

function visits = read_lines(lines)
    name = fullfile(TMPDIR, "weblog.log");
    fd = mopen(name, "wb");
    mput(ascii(strcat(lines, ascii(10))), "uc", fd);
    mclose(fd);
    visits = weblog_read(name);
    mdelete(name);
endfunction

// The example of Apache's documentation, in both formats
common = "127.0.0.1 - frank [10/Oct/2000:13:55:36 -0700] ""GET /apache_pb.gif HTTP/1.0"" 200 2326";
combined = common + " ""http://www.example.com/start.html"" ""Mozilla/4.08 [en] (Win98; I ;Nav)""";
visits = read_lines([common; combined]);
assert_checkequal(visits.address, ["127.0.0.1"; "127.0.0.1"]);
assert_checkequal(visits.user, ["frank"; "frank"]);
assert_checkequal(visits.time, [971211336; 971211336]);
assert_checkequal(visits.method, ["GET"; "GET"]);
assert_checkequal(visits.path, ["/apache_pb.gif"; "/apache_pb.gif"]);
assert_checkequal(visits.query, [""; ""]);
assert_checkequal(visits.status, [200; 200]);
assert_checkequal(visits.bytes, [2326; 2326]);
assert_checkequal(visits.referer, [""; "http://www.example.com/start.html"]);
assert_checkequal(visits.agent, [""; "Mozilla/4.08 [en] (Win98; I ;Nav)"]);
assert_checkequal(visits.skipped, 0);

// What real files hold as well
visits = read_lines([
    "2001:db8::1 - - [29/Feb/2024:23:59:59 +0530] ""POST /a b?x=1?y HTTP/1.1"" 302 - ""-"" ""-"""
    "192.0.2.1 - - [01/Jan/1970:00:00:00 +0000] ""\x16\x03\x01"" 400 150 ""-"" ""-"""
    "192.0.2.2 - - [31/Dec/2026:23:59:59 +0000] ""GET /?q=\""a b\"" HTTP/2.0"" 200 5 ""-"" ""A \""quoted\"" agent"" 0.021"
    "192.0.2.3 - - [31/Dec/2026:23:59:59 +0000] ""GET / HTTP/2.0"" 200 5 ""-"" ""ends with a backslash \\"""
    ""
    "a line of something else"
    "192.0.2.4 - - [31/Foo/2026:23:59:59 +0000] ""GET / HTTP/2.0"" 200 5 ""-"" ""x"""
    "192.0.2.5 - - [31/Dec/2026:23:59:59 +0000] """" 408 0"]);
assert_checkequal(visits.skipped, 2);
assert_checkequal(visits.address, ["2001:db8::1"; "192.0.2.1"; "192.0.2.2"; "192.0.2.3"; "192.0.2.5"]);
assert_checkequal(visits.time(1:2), [1709231399; 0]);
assert_checkequal(visits.path, ["/a b"; "\x16\x03\x01"; "/"; "/"; ""]);
assert_checkequal(visits.query, ["x=1?y"; ""; "q=\""a b\"""; ""; ""]);
assert_checkequal(visits.method, ["POST"; ""; "GET"; "GET"; ""]);
assert_checkequal(visits.bytes, [0; 150; 5; 5; 0]);
assert_checkequal(visits.agent, [""; ""; "A \""quoted\"" agent"; "ends with a backslash \\"; ""]);

// One line, one line end, an empty file, a missing one, a wrong name
visits = read_lines(combined);
assert_checkequal(list(visits.address, visits.path, visits.bytes, visits.skipped), list("127.0.0.1", "/apache_pb.gif", 2326, 0));
visits = read_lines(["" ""]);
assert_checkequal(list(visits.time, visits.skipped), list([], 0));
visits = read_lines("");
assert_checkequal(list(visits.time, visits.path), list([], []));
assert_checkequal(visits.skipped, 0);
assert_checktrue(execstr("weblog_read(""/no/such/file"")", "errcatch") <> 0);
assert_checktrue(execstr("weblog_read(3)", "errcatch") <> 0);
