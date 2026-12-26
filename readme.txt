Web Server Log for Scilab
=========================

Reads the access log of Apache, Nginx or LiteSpeed into columns, and answers the
first questions of whoever runs a site.

    --> visits = weblog_read("access.log");
    --> [pages, hits] = weblog_top(visits.path, 10)
    --> [most, start] = weblog_peak(visits.time, 60) // the busiest minute
    --> weblog_workers(most / 60, 0.8)            // PHP workers for it
    --> weblog_plot(visits)

Install        --> atomsInstall("weblog")
Read more      --> help weblog
Try            --> exec demos/shop.dem.sce
Build          --> exec builder.sce ; exec loader.sce
Test           --> test_run("path/of/this/folder")

The functions are written in Scilab only. There is nothing to compile, and no
connection is needed. The log of the demo is invented: its addresses belong to
the ranges that are kept for documentation. MIT license, see license.txt.

ArabyHost, https://arabyhost.com/en/, support@arabyhost.com
