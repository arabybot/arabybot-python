timeout 780 python3 t.py > ../out/sum.txt 2>&1
cp rows-out.txt ../out/rows-out.txt 2>/dev/null
cat rows-out.txt >> ../out/sum.txt 2>/dev/null
exit 0
