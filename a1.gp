set terminal pngcairo size 800,500 font 'IBM Plex Sans Arabic,13'
set output 'a1.png'
set title 'رسائل واتساب في أسبوع'
set xlabel 'اليوم'
set ylabel 'عدد الرسائل'
set yrange [0:*]
set grid ytics
plot 'week.dat' using 0:2:xtic(1) with linespoints lw 2 pt 7 title 'الرسائل'
