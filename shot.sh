O=$PWD/../out/s; T=$PWD; export DISPLAY=:99
Xvfb :99 -screen 0 1100x720x24 > /dev/null 2>&1 & sleep 2
(openbox > /dev/null 2>&1 &) ; sleep 1
mkdir -p $HOME/.vim/doc; cp doc/* $HOME/.vim/doc/; vim -es -u NONE -c "helptags ~/.vim/doc" -c q; ls $HOME/.vim/doc
vim --version | head -3; vim --version | grep -oE '[+-](arabic|rightleft|multi_lang|keymap)'
one(){ n=$1; shift; "$@" > /dev/null 2>&1 & P=$!; sleep 7; import -window root $O/$n.png; kill $P; sleep 1; }
V='vim -u NONE -c "set nocp helplang=ar termbidi encoding=utf-8" -c help -c only'
one vte xfce4-terminal --disable-server --geometry 100x30 -x bash -c "$V"
one vte-auto xfce4-terminal --disable-server --geometry 100x30 -x bash -c "printf '\033[?2501h'; $V"
one konsole konsole --geometry 1000x640 -e bash -c "$V"
one mlterm mlterm -g 100x30 -e bash -c "$V"
one xterm xterm -geometry 100x30 -e bash -c "$V"
one gvim gvim -f -u NONE -c "set nocp helplang=ar encoding=utf-8 columns=100 lines=30" -c help -c only
one gvim-rl gvim -f -u NONE -c "set nocp helplang=ar encoding=utf-8 columns=100 lines=30" -c help -c only -c "set arabic"
one gvim-font gvim -f -u NONE -c "set nocp helplang=ar encoding=utf-8 columns=100 lines=30 guifont=DejaVu\ Sans\ Mono\ 12" -c help -c only -c "set arabic"
