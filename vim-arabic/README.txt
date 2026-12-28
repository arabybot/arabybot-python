Vim help in Arabic
==================

doc/help.arx      main help file (:help)
doc/usr_01.arx    user manual, chapter 1: about the manuals
doc/usr_02.arx    user manual, chapter 2: the first steps in Vim
doc/arabic.arx    Arabic support in Vim, with a note on terminals
doc/tags-ar       tags file for the four files above
tutor/tutor1.ar   the Vim tutor, chapter 1
vimrc-arabic.vim  settings for the terminal

Install (Linux, Unix)
---------------------
	mkdir -p ~/.vim/pack/arabic/start
	unzip vim-arabic-help.zip -d ~/.vim/pack/arabic/start
	cat ~/.vim/pack/arabic/start/vim-arabic/vimrc-arabic.vim >> ~/.vimrc

Then start Vim and type :help
The English text stays one step away:  :help help.txt@en

The tutor (copy it first, the lessons change the text):
	cp ~/.vim/pack/arabic/start/vim-arabic/tutor/tutor1.ar .
	vim tutor1.ar

Made for Vim 9.2 (files of 28 December 2026). Works from Vim 9.0 on.

Rights
------
Translated and adapted from the documentation of Vim by ArabyBot,
https://arabybot.com/guides/vim-arabic, 28 December 2026.
The original is at https://github.com/vim/vim (runtime/doc and
runtime/tutor). User manual and reference manual: Copyright (c) 1988 by
Bram Moolenaar, distributed under the Open Publication License, v1.0 or
later, https://opencontent.org/openpub/ . The same terms apply to this
translation. The tutor is part of Vim and under the Vim licence
(:help license). The translation was not reviewed or endorsed by the authors of Vim.
