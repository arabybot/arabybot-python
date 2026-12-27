shot(){ import -window root ../out/$1.png; }
click(){ xdotool mousemove $1 $2; sleep .4; xdotool click 1; sleep .8; }
click 1044 87; sleep 1; xdotool mousemove 1090 700; sleep .5; shot day-clean
xdotool key ctrl+End; sleep 1; shot day-end
cp short.md ~/short.md; dbus-run-session -- typora --no-sandbox ~/short.md > /dev/null 2>&1 & sleep 6
S=$(xdotool search --onlyvisible --name 'short' | tail -1); echo "short $S"
xdotool windowactivate $S; xdotool windowsize $S 900 900; xdotool windowmove $S 0 0; sleep 1.5
click 300 400; xdotool key ctrl+End; sleep .5; xdotool key Return; sleep .5
xdotool type --delay 80 'عنصر جديد من كلمتين'; sleep .5; xdotool key Return; sleep .5
xdotool type --delay 60 'New item typed here'; sleep .5; xdotool key Return; sleep .4; xdotool key Tab; sleep .4
xdotool type --delay 80 'سطر فيه Word جوه'; sleep .5; shot typed; xdotool key Home; sleep .3; xdotool type --delay 80 'قبل '; xdotool key End; xdotool type --delay 80 ' بعد'; sleep .5; shot typed2
xdotool key Return; sleep .3; xdotool key Return; sleep .3; xdotool key Return; sleep .3; xdotool type --delay 80 '1. '; sleep .4; xdotool type --delay 80 'أول خطوة'; xdotool key Return; sleep .3; xdotool type --delay 60 'second'; sleep .5
xdotool key Return; xdotool key Return; sleep .3; xdotool type --delay 80 '- [ ] '; sleep .4; xdotool type --delay 80 'مهمة'; sleep .6; shot typed3
xdotool key ctrl+s; sleep 1; cat ~/short.md; echo; echo ---
xdotool windowminimize $S; sleep 1; xdotool windowactivate $W; sleep 1
