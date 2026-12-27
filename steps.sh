shot(){ import -window root ../out/$1.png; }
W=$(xdotool search --onlyvisible --name 'sample' | tail -1); echo "main $W"
click(){ xdotool mousemove $1 $2; sleep .4; xdotool click 1; sleep .8; }
xdotool windowactivate $W; xdotool windowsize $W 1100 1500; xdotool windowmove $W 0 0; sleep 2
xdotool key alt+t; sleep 1; click 308 206; sleep 3; shot day
xdotool mousemove 1090 700; 
W=$W . ./more.sh
xdotool key alt+t; sleep 1; click 328 174; sleep 3; shot night
xdotool key ctrl+shift+1; sleep 2; shot night-outline
xdotool key ctrl+shift+1; sleep 1; xdotool key F8; sleep 1; shot night-focus; xdotool key F8; sleep 1
xdotool key ctrl+slash; sleep 2; shot night-source; xdotool key ctrl+slash; sleep 1
xdotool key alt+t; sleep 1; click 308 206; sleep 2
xdotool key alt+f; sleep 1; shot menu-file
