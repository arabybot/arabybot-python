set terminal pngcairo size 800,500 font 'IBM Plex Sans Arabic,13'
set output 'a2.png'
set title 'الرسائل والطلبات كل يوم'
set style data histograms
set style fill solid 0.9 noborder
set boxwidth 0.9
set yrange [0:*]
set grid ytics
set key top left
plot 'week.dat' using 2:xtic(1) title 'الرسائل' lc rgb '#5b2bd6', '' using 3 title 'الطلبات' lc rgb '#f2a33a'
