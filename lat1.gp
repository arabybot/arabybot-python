set encoding utf8
set terminal pngcairo size 800,450 font "IBM Plex Sans Arabic,13"
set output "lat1.png"
rtl(s) = "\342\200\253" . s . "\342\200\254"
set title rtl("WhatsApp: أرسلنا 590 رسالة (الخميس).")
set yrange [0:700]; set xrange [-0.4:6.4]; set grid ytics; unset key
plot "week.dat" using 0:2:xtic(1) with linespoints lw 2 pt 7 lc rgb "#5b2bd6"
