set encoding utf8
set terminal pngcairo size 800,450 font "IBM Plex Sans Arabic,13"
set output "digits.png"

set title "رسائل واتساب في أسبوع"
set ylabel "عدد الرسائل"
set yrange [0:700]
set xrange [-0.4:6.4]
set grid ytics
unset key

digit(c) = strstrt("0123456789", c)
ar(s) = strlen(s) == 0 ? "" : \
  (digit(s[1:1]) ? word("٠ ١ ٢ ٣ ٤ ٥ ٦ ٧ ٨ ٩", digit(s[1:1])) : s[1:1]) . ar(s[2:*])

set for [n=0:700:100] ytics add (ar(sprintf("%d", n)) n)
plot "week.dat" using 0:2:xtic(1) with linespoints lw 2 pt 7 lc rgb "#5b2bd6"
