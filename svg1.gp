set encoding utf8
set terminal svg size 800,450 font "IBM Plex Sans Arabic,16"
set output "svg1.svg"
rtl(s) = "\342\200\253" . s . "\342\200\254"
set title rtl("أرسلنا 590 رسالة على WhatsApp (الخميس).")
set yrange [0:700]; set xrange [-0.4:6.4]; set grid ytics; unset key
plot "week.dat" using 0:2:xtic(1) with linespoints lw 2 pt 7 lc rgb "#5b2bd6"
