set encoding utf8
set terminal png size 800,450 font "/usr/local/share/fonts/ar/Plex.ttf" 13
set output "gd.png"

set title "رسائل واتساب في أسبوع"
set ylabel "عدد الرسائل"
set yrange [0:700]
set xrange [-0.4:6.4]
set grid ytics
unset key

plot "week.dat" using 0:2:xtic(1) with linespoints lw 2 pt 7 lc rgb "#5b2bd6"
