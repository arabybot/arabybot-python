exec("demos/shop.dem.sce", -1);
f = gcf(); f.axes_size = [900 480]; f.background = 8;
O = getenv("O");
xs2png(f, O + "/plot.png");
// a large file
lines = mgetl("demos/access.log");
fd = mopen(TMPDIR + "/big.log", "wb"); for i = 1:60, mputl(lines, fd); end; mclose(fd);
info = fileinfo(TMPDIR + "/big.log"); 
tic(); log = weblog_read(TMPDIR + "/big.log"); mprintf("%d lines, %.0f MB: %.1f s\n", size(log.time, 1), info(1) / 1e6, toc());
assert_checkequal(size(log.time, 1), 60 * 1744); assert_checkequal(log.skipped, 0); assert_checkequal(sum(log.bytes), 60 * 56439837);
tic(); weblog_top(log.path, 10); weblog_top(log.address, 10); [most, s] = weblog_peak(log.time); mprintf("counting: %.1f s\n", toc());
disp(most);
