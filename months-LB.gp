set encoding utf8
set terminal pngcairo size 800,450 font "IBM Plex Sans Arabic,13"
set title "رسائل واتساب كل شهر في 2026"
set yrange [0:4000]
set grid ytics
unset key
set output "months-LB.png"
set locale "ar_LB.UTF-8"
set datafile separator ","
set xdata time
set timefmt "%Y-%m-%d"
set format x "%B"
set xtics rotate by 45 right

plot "year.csv" using 1:2 with linespoints lw 2 pt 7
