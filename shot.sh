O=$PWD/../out/s; export DISPLAY=:99
Xvfb :99 -screen 0 1500x1100x24 > /dev/null 2>&1 & sleep 2
(openbox > /dev/null 2>&1 &) ; sleep 1
cp vim-arabic/doc/tags-ar tags.old; vim -es -c "helptags vim-arabic/doc" -c q; cmp tags.old vim-arabic/doc/tags-ar && echo tags same
which zip || sudo apt-get install -y zip > /dev/null 2>&1; zip -qrX vim-arabic-help.zip vim-arabic; cp vim-arabic-help.zip $O/
P=$HOME/.vim/pack/arabic/start; mkdir -p $P; unzip -q vim-arabic-help.zip -d $P; cat $P/vim-arabic/vimrc-arabic.vim >> $HOME/.vimrc
cp $HOME/.vim/pack/arabic/start/vim-arabic/tutor/tutor1.ar .
one(){ n=$1; shift; "$@" > /dev/null 2>&1 & P=$!; sleep 7; import -window root $O/$n.png; mogrify -trim +repage $O/$n.png; kill $P; sleep 1; }
t(){ n=$1; g=$2; shift; shift; one $n xfce4-terminal --disable-server --hide-menubar --hide-scrollbar --hide-borders --geometry $g --font='DejaVu Sans Mono 15' --color-bg='#fffdf6' --color-text='#1d1d1d' -x bash -c "$*"; }
t help 80x30 'vim -c help -c only -c "set noruler laststatus=0 noshowcmd shortmess+=F" -c "echo"'
t usr02 80x26 'vim -c "help 02.2" -c only -c "normal zt" -c "set noruler" -c "echo"'
t tut 80x24 'vim tutor1.ar -c "/1.2.2:" -c "normal kzt" -c "set noruler" -c "echo"'
t tuts 46x20 'vim tutor1.ar -c "/1.1.3:" -c "normal kzt" -c "set noruler" -c "echo"'
printf 'اكتب الأمر :wq ثم اضغط Enter\nالاسم Mohamed والعمر 30\n:q! الخروج دون حفظ\n' > m.txt
t mixright 44x5 'vim m.txt -c "set noruler laststatus=0" -c "echo"'
t mixwrong 44x5 'vim -u NONE m.txt -c "set nocp encoding=utf-8 termbidi noruler laststatus=0" -c "echo"'
one gvimar gvim -f -u NONE -c "set encoding=utf-8 guioptions= guifont=DejaVu\ Sans\ Mono\ 15 columns=44 lines=5 arabic noruler laststatus=0" m.txt
one gvimno gvim -f -u NONE -c "set encoding=utf-8 guioptions= guifont=DejaVu\ Sans\ Mono\ 15 columns=44 lines=5 noruler laststatus=0" m.txt
