set encoding utf8
set locale "ar_EG.UTF-8"
set terminal pngcairo size 800,450 font "IBM Plex Sans Arabic,13"
set output "months.png"

set datafile separator ","
set xdata time
set timefmt "%Y-%m-%d"
set format x "%B"
set xtics rotate by 45 right
set title "رسائل واتساب كل شهر في 2026"
set yrange [0:4000]
set grid ytics
unset key

plot "year.csv" using 1:2 with linespoints lw 2 pt 7 lc rgb "#5b2bd6"
