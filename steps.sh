shot(){ import -window root ../out/$1.png; }
W=$(xdotool search --onlyvisible --name 'sample' | tail -1); echo "main $W"
xdotool key Escape; sleep 1; shot 2
[ -n "$W" ] && xdotool windowactivate $W && xdotool windowsize $W 1100 1500 && xdotool windowmove $W 0 0; sleep 2; shot 3
xdotool key alt+t; sleep 2; shot 4
