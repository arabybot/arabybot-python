shot(){ import -window root ../out/$1.png; }
click(){ xdotool mousemove $1 $2; sleep .4; xdotool click 1; sleep .8; }
click 882 893; click 206 856; shot checked
click 722 650; xdotool key End; sleep .5; xdotool key Return; sleep .5; xdotool type --delay 60 'عنصر جديد من كلمتين'; sleep .5; xdotool key Return; sleep .5; xdotool type --delay 60 'New item typed here'; sleep 1; shot typed
xdotool key Return; xdotool type --delay 60 'سطر Word تاني'; sleep .4; xdotool key Home; sleep .3; xdotool type 'اول '; sleep .3; xdotool key End; xdotool type ' اخر'; sleep .5; shot typed2
xdotool key ctrl+s; sleep 1; sed -n 10,22p ~/sample.md
