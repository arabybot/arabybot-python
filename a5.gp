set terminal pngcairo size 800,500 font 'IBM Plex Sans Arabic,13'
set output 'a5.png'
D(s) = strlen(s) == 0 ? '' : (strstrt('0123456789', s[1:1]) ? word('٠ ١ ٢ ٣ ٤ ٥ ٦ ٧ ٨ ٩', strstrt('0123456789', s[1:1])) : s[1:1]) . D(s[2:*])
set title 'المبيعات بالأرقام '.D('0123456789')
set yrange [0:700]
set for [i=0:700:100] ytics add (D(sprintf('%d', i)) i)
plot 'week.dat' using 0:2:xtic(1) with linespoints lw 2 pt 7 notitle
