shot(){ import -window root ../out/$1.png; }
W=$(xdotool search --onlyvisible --name 'sample' | tail -1); echo "main $W"
click(){ xdotool mousemove $1 $2; sleep .4; xdotool click 1; sleep .8; }
xdotool windowactivate $W; xdotool windowsize $W 1100 1500; xdotool windowmove $W 0 0; sleep 2
click 1040 87; sleep 1; xdotool mousemove 1090 700; sleep .5; shot before
xdotool key alt+t; sleep 1; click 308 206; sleep 3; xdotool mousemove 1090 700; shot day
xdotool key alt+t; sleep 1; click 328 174; sleep 3; xdotool mousemove 1090 700; shot night
xdotool key ctrl+shift+1; sleep 2; shot night-outline; xdotool key ctrl+shift+1; sleep 1
xdotool key ctrl+slash; sleep 2; shot night-source; xdotool key ctrl+slash; sleep 1
xdotool key alt+t; sleep 1; click 308 206; sleep 2
xdotool key alt+f; sleep 1; click 40 644; sleep 1; shot export-menu; click 340 644; sleep 3; shot export-dialog; xdotool key Return; sleep 8; shot export-after; ls -la ~/*.pdf && pdftoppm -r 80 -png ~/sample.pdf ../out/pdf
(npm i --silent playwright && npx playwright install --with-deps webkit) > /tmp/wk.log 2>&1; node wk.mjs
