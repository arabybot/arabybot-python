set terminal png size 800,500 font '/usr/local/share/fonts/ar/Plex.ttf' 13
set output 'b-gdpng.png'
R(s) = "\u202B".s."\u202C"
set title 'السعر 1,500 جنيه على WhatsApp (خصم 10%).'
set xlabel R('السعر 1,500 جنيه على WhatsApp (خصم 10%).')
set ylabel 'عدد الرسائل'
set yrange [0:*]
plot 'week.dat' using 0:2:xtic(1) with linespoints lw 2 pt 7 title 'الرسائل'
