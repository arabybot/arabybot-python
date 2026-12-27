shot(){ import -window root ../out/$1.png; }
click(){ xdotool mousemove $1 $2; sleep .4; xdotool click 1; sleep .8; }
W=$(xdotool search --onlyvisible --name 'sample' | tail -1); echo "main $W"
xdotool windowactivate $W; xdotool windowsize $W 1100 1500; xdotool windowmove $W 0 0; sleep 2
click 1040 87; sleep 1; xdotool mousemove 1090 1490; sleep .5; shot before
xdotool key alt+t; sleep 1; click 308 206; sleep 3; xdotool mousemove 1090 1490; sleep 1; shot day
xdotool key alt+t; sleep 1; click 328 174; sleep 3; xdotool mousemove 1090 1490; sleep 1; shot night
xdotool key alt+t; sleep 1; click 308 206; sleep 2
xdotool key alt+f; sleep 1; click 40 644; sleep 1; click 340 644; sleep 3; click 1049 1147; sleep 10; ls -la ~/*.pdf && pdftoppm -r 80 -png ~/sample.pdf ../out/pdf
cp rlm.md ~/rlm.md; dbus-run-session -- typora --no-sandbox ~/rlm.md > /dev/null 2>&1 & sleep 7
S=$(xdotool search --onlyvisible --name 'rlm' | tail -1); echo "rlm $S"; xdotool windowactivate $S; xdotool windowsize $S 1100 1500; xdotool windowmove $S 0 0; sleep 2; xdotool mousemove 1090 1490; sleep 1; shot rlm
