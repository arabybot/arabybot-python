set encoding utf8
set terminal pngcairo size 800,450 font "IBM Plex Sans Arabic,13"
set output "bars.png"

set title "الرسائل والطلبات في أسبوع"
set style data histograms
set style fill solid noborder
set boxwidth 0.9
set yrange [0:700]
set grid ytics
set key top right

plot "week.dat" using 2:xtic(1) title "الرسائل" lc rgb "#5b2bd6", \
     "" using 3 title "الطلبات" lc rgb "#d9822b"
