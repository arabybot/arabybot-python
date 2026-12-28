" Arabic help first, and mixed Arabic/English lines in the right order.
" For terminals that order both directions themselves (GNOME Terminal,
" Xfce Terminal and others built on VTE, and mlterm). Not for gVim.
set encoding=utf-8 termbidi helplang=ar
let &t_ti ..= "\e[?2501h"
let &t_te = "\e[?2501l" .. &t_te
