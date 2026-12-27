set terminal pngcairo size 800,500 font 'IBM Plex Sans Arabic,13'
set output 'a4.png'
set locale 'ar_EG.UTF-8'
set datafile separator ','
set xdata time
set timefmt '%Y-%m-%d'
set format x '%B'
set xtics rotate by 45 right
set title 'الرسائل كل شهر في 2026'
set yrange [0:*]
plot 'year.csv' using 1:2 with linespoints lw 2 pt 7 notitle
