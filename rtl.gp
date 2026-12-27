set encoding utf8
set terminal svg size 800,450 font "IBM Plex Sans Arabic,16"
set output "rtl.svg"
rtl(s) = "\342\200\253" . s . "\342\200\254"
set title rtl("أرسلنا 590 رسالة على WhatsApp (الخميس).")
plot sin(x), x**2
