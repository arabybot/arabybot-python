set encoding utf8
set terminal pngcairo size 800,450 font "IBM Plex Sans Arabic,13"
set output "right.png"

set title "رسائل واتساب في أسبوع"
set ylabel "عدد الرسائل"
set yrange [0:700]
set grid ytics
unset key

set xrange [6.4:-0.4]
set y2range [0:700]
set y2label "عدد الرسائل" rotate by 90
unset ytics
unset ylabel
set y2tics
set grid y2tics

plot "week.dat" using 0:2:xtic(1) axes x1y2 with linespoints lw 2 pt 7
