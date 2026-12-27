set terminal pngcairo size 800,500 font 'IBM Plex Sans Arabic,13'
set output 'a7.png'
R(s) = "\u202B".s."\u202C"
set multiplot layout 2,2
set title 'WhatsApp: عدد الرسائل (خصم 10%).'; plot x notitle
set title R('WhatsApp: عدد الرسائل (خصم 10%).'); plot x notitle
set title "رسائل الأسبوع الأول\nمن يناير (2026)."; plot x title 'الخط الأزرق'
set title 'السعر 1,500 جنيه على WhatsApp (خصم 10%).'; set label 1 'الذروة: 590 رسالة (الخميس).' at 0,0; set arrow from 0,0 to 5,5; plot x notitle
unset multiplot
