O=$PWD/../out/s; export DISPLAY=:99
Xvfb :99 -screen 0 1000x760x24 > /dev/null 2>&1 & sleep 2
(openbox > /dev/null 2>&1 &) ; sleep 1
mkdir -p $HOME/.vim/doc; cp doc/* $HOME/.vim/doc/; cp vimrc $HOME/.vimrc; vim -es -c "helptags ~/.vim/doc" -c q; ls $HOME/.vim/doc; wc -l $HOME/.vim/doc/tags-ar; head -3 $HOME/.vim/doc/tags-ar
# every link of the Arabic files must lead somewhere, and Arabic tags win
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
vim -u $HOME/.vimrc -N -es -S links.vim < /dev/null > /dev/null 2>&1; cat links.txt
one(){ n=$1; shift; "$@" > /dev/null 2>&1 & P=$!; sleep 7; import -window root $O/$n.png; kill $P; sleep 1; }
X="xfce4-terminal --disable-server --geometry 92x36 --font=DejaVu\ Sans\ Mono\ 12 --color-bg=#fffdf6 --color-text=#1d1d1d"
t(){ n=$1; shift; one $n xfce4-terminal --disable-server --hide-menubar --hide-scrollbar --geometry 92x34 --color-bg='#fffdf6' --color-text='#1d1d1d' -x bash -c "$*"; }
t help 'vim -c help -c only'
t arabic 'vim -c "help arabic.txt" -c only -c "normal 30jzt"'
t usr02 'vim -c "help usr_02.txt" -c only -c "/02.2\\*" -c "normal zt"'
t tutor 'cp tutor/tutor1.ar T; vim T -c "normal gg"'
t tutor2 'vim T -c "/1.1.3" -c "normal kzt"'
t tutor3 'vim T -c "/1.2.6" -c "normal kzt"'
one mlterm mlterm -g 92x34 -e bash -c 'vim T -c "/1.1.3" -c "normal kzt"'
one mlhelp mlterm -g 92x34 -e bash -c 'vim -c help -c only'
