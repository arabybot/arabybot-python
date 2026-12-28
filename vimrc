set nocompatible
set encoding=utf-8 termbidi helplang=ar
let &t_ti ..= "\e[?2501h"
let &t_te = "\e[?2501l" .. &t_te
syntax on
