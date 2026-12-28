#!/bin/bash
# how this bash treats Arabic text; run with different LC_ALL values
x='محمد'; y='مُحَمَّد'
echo "locale LC_ALL=${LC_ALL-unset} LANG=${LANG-unset} charmap=$(locale charmap 2>/dev/null)"
echo "length: ${#x} with vowels ${#y}"
echo "first two: ${x:0:2}"
printf 'printf width: [%-10s]\n' "$x"
printf 'printf %%ls   : [%-10ls]\n' "$x" 2>&1
printf 'precision: [%.2s]\n' "$x" | od -An -c | head -1
[[ 'أحمد' =~ ^[ء-ي]+$ ]] && echo "range ء-ي: matches" || echo "range ء-ي: no"
[[ 'أحمد' =~ ^[[:alpha:]]+$ ]] && echo "class alpha: matches" || echo "class alpha: no"
[[ 'ahmed' =~ ^[ء-ي]+$ ]] && echo "range ء-ي takes latin: YES" || echo "range takes latin: no"
echo "replace in bash: $(n='أحمد إبراهيم آدم'; echo "${n//[أإآ]/ا}")"
echo "sed: $(echo 'أحمد إبراهيم آدم' | sed 's/[أإآ]/ا/g')"
echo "tr: $(echo 'أحمد إبراهيم آدم' | tr 'أإآ' 'ا')"
echo "tr digits: $(echo '٢٠٢٦' | tr '٠١٢٣٤٥٦٧٨٩' '0123456789')"
echo "sed digits: $(echo '٢٠٢٦' | sed 'y/٠١٢٣٤٥٦٧٨٩/0123456789/')"
d='٢٠٢٦'; for i in {0..9}; do a='٠١٢٣٤٥٦٧٨٩'; d=${d//${a:i:1}/$i}; done; echo "bash digits: $d"
echo "sort: $(printf 'يوسف\nأحمد\nباسم\nإبراهيم\nاسماء\nآدم\nفاطمة\nپرویز\n' | sort | tr '\n' ' ')"
cd "$(mktemp -d)"; touch 'تقرير يناير.txt'; echo "ls: $(ls)"; echo "glob: $(echo *)"; ls | cat
echo "cut -c1-3: $(echo 'محمد' | cut -c1-3 | od -An -tx1)"
echo "wc -m: $(printf 'محمد' | wc -m)"
printf 'grep -c with range: '; echo 'أحمد' | grep -cE '^[ء-ي]+$'
