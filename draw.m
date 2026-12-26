v = argv (){end};
pkg load arabic-text weblog
months = {"يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو"};
f = figure ("visible", "off", "position", [0, 0, 1300, 470]);
for k = 1:2
  subplot (1, 2, k);
  bar ([12, 30, 21, 26, 34, 29], "facecolor", [0.427, 0.227, 0.878]);
  set (gca, "fontname", "DejaVu Sans", "fontsize", 13, "ygrid", "on");
  if (k == 1)
    set (gca, "xticklabel", months); title ("مبيعات 2026 (ألف جنيه)", "fontsize", 17);
    xlabel ("Without arabic_label", "interpreter", "none");
  else
    set (gca, "xticklabel", arabic_label (months)); title (arabic_label ("مبيعات 2026 (ألف جنيه)"), "fontsize", 17);
    xlabel ("With arabic_label", "interpreter", "none");
  endif
endfor
print (f, ["/out/pic/before-after-" v ".png"], "-dpng", "-r110");
close (f);
t0 = (datenum (2026, 12, 26) - datenum (1970, 1, 1)) * 86400;
rand ("seed", 7);
h = 24 * rand (6000, 1); keep = rand (6000, 1) < 0.25 + 0.75 * exp (-((h - 14) / 4) .^ 2);
visits.time = t0 + 3600 * h(keep);
s = rand (sum (keep), 1); visits.status = 200 + 100 * (s > 0.8) + 104 * (s > 0.93); visits.status(s > 0.985) = 500;
f = figure ("visible", "off", "position", [0, 0, 1100, 480]);
weblog_plot (visits, 1800); set (gca, "fontname", "DejaVu Sans", "fontsize", 12);
print (f, ["/out/pic/weblog-" v ".png"], "-dpng", "-r110");
## speed on a larger file
name = tempname (); fid = fopen (name, "w");
for k = 1:20000
  fprintf (fid, "192.0.2.%d - - [26/Dec/2026:%02d:%02d:%02d +0000] \"GET /p/%d?x=1 HTTP/2\" 200 %d \"-\" \"Mozilla/5.0\"\n", mod (k, 250), floor (k/900), mod (floor (k/60), 60), mod (k, 60), mod (k, 70), k);
endfor
fclose (fid); tic; w = weblog_read (name); printf ("20000 lines in %.1f s, skipped %d\n", toc, w.skipped);
