exec("demos/shop.dem.sce", -1);
f = gcf(); f.axes_size = [900 480]; f.background = 8;
O = getenv("O");
xs2png(f, O + "/plot.png");
// a large file
lines = mgetl("demos/access.log");
fd = mopen(TMPDIR + "/big.log", "wb"); for i = 1:60, mputl(lines, fd); end; mclose(fd);
info = fileinfo(TMPDIR + "/big.log"); 
tic(); visits = weblog_read(TMPDIR + "/big.log"); mprintf("%d lines, %.0f MB: %.1f s\n", size(visits.time, 1), info(1) / 1e6, toc());
assert_checkequal(size(visits.time, 1), 60 * 1744); assert_checkequal(visits.skipped, 0); assert_checkequal(sum(visits.bytes), 60 * 56439837);
tic(); weblog_top(visits.path, 10); weblog_top(visits.address, 10); [most, s] = weblog_peak(visits.time); mprintf("counting: %.1f s\n", toc());
disp(most);
