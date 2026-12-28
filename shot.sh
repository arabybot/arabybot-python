O=$PWD/../out/s; export DISPLAY=:99
Xvfb :99 -screen 0 1000x760x24 > /dev/null 2>&1 & sleep 2
(openbox > /dev/null 2>&1 &) ; sleep 1
vim -es -c "helptags vim-arabic/doc" -c q; cp vim-arabic/doc/tags-ar ../out/s/tags-ar.txt
which zip || sudo apt-get install -y zip > /dev/null 2>&1; zip -qr vim-arabic-help-1.0.zip vim-arabic; unzip -l vim-arabic-help-1.0.zip | tail -12
P=$HOME/.vim/pack/arabic/start; mkdir -p $P; unzip -q vim-arabic-help-1.0.zip -d $P; cat $P/vim-arabic/vimrc-arabic.vim >> $HOME/.vimrc; ls $P/vim-arabic/doc
cat > links.vim <<'V'
let bad=[] | let n=0 | let ar=0
for f in glob('~/.vim/doc/*.arx',0,1)
  for l in readfile(f)
    let i=0
    while 1
      let m=matchstrpos(l,'|\zs[^| \t]\+\ze|',i)
      if m[1]<0 | break | endif
      let i=m[2]+1 | let n+=1
      try
        silent exe 'help '.escape(m[0],'|"')
        if expand('%:e')=='arx' | let ar+=1 | endif
        helpclose
      catch
        call add(bad,fnamemodify(f,':t').': '.m[0].' '.v:exception)
      endtry
    endwhile
  endfor
endfor
call writefile(['links '.n.' arabic targets '.ar]+bad,'links.txt') | qa!
V
sed -i "s#glob('~/.vim/doc/\*.arx',0,1)#glob('~/.vim/pack/arabic/start/vim-arabic/doc/*.arx',0,1)#" links.vim
vim -u $HOME/.vimrc -N -es -S links.vim < /dev/null > /dev/null 2>&1; cat links.txt
one(){ n=$1; shift; "$@" > /dev/null 2>&1 & P=$!; sleep 7; import -window root $O/$n.png; kill $P; sleep 1; }
t(){ n=$1; shift; one $n xfce4-terminal --disable-server --hide-menubar --hide-scrollbar --geometry 92x34 --color-bg='#fffdf6' --color-text='#1d1d1d' -x bash -c "$*"; }
cp $HOME/.vim/pack/arabic/start/vim-arabic/tutor/tutor1.ar .
t help 'vim -c help -c only'
t en 'vim -c "help help.txt@en" -c only'
t arabic 'vim -c "help arabic.txt" -c only'
t arabic2 'vim -c "help arabic-terminal" -c only -c "normal zt"'
t arabic3 'vim -c "help arabickeymap" -c only -c "normal zt"'
t usr01 'vim -c "help 01.2" -c only -c "normal zt"'
t usr02 'vim -c "help 02.7" -c only -c "normal zt"'
t usr02b 'vim -c "help help-summary" -c only -c "normal 30jzt"'
t tut1 'vim tutor1.ar'
t tut2 'vim tutor1.ar -c "/1.1.2:" -c "normal kzt"'
t tut3 'vim tutor1.ar -c "/1.2.2:" -c "normal kzt"'
t tut4 'vim tutor1.ar -c "/1.4.4:" -c "normal kzt"'
t tut5 'vim tutor1.ar -c "/1.5.3:" -c "normal kzt"'
t tut6 'vim tutor1.ar -c "/1.6.4:" -c "normal kzt"'
t tut7 'vim tutor1.ar -c "/1.7.3:" -c "normal kzt"'
one mlhelp mlterm -g 92x34 -e bash -c 'vim -c help -c only'
