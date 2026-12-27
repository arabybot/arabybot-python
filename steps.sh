shot(){ import -window root ../out/$1.png; }
click(){ xdotool mousemove $1 $2; sleep .4; xdotool click 1; sleep .8; }
W=$(xdotool search --onlyvisible --name 'sample' | tail -1); echo "main $W"
xdotool windowactivate $W; xdotool windowsize $W 1100 1500; xdotool windowmove $W 0 0; sleep 2
click 1040 87; sleep 1; xdotool key alt+t; sleep 1; click 308 206; sleep 3; xdotool mousemove 1090 700; shot rlm
