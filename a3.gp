set terminal pngcairo size 800,500 font 'IBM Plex Sans Arabic,13'
set output 'a3.png'
set title 'رسائل واتساب في أسبوع، يُقرأ من اليمين'
set xrange [6.5:-0.5]
set yrange [0:*]; set y2range [0:700]
unset ytics; set y2tics; set grid y2tics
set y2label 'عدد الرسائل'
plot 'week.dat' using 0:2:xtic(1) axes x1y2 with linespoints lw 2 pt 7 notitle
