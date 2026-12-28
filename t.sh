H=$PWD; mkdir -p ../out; O=$(cd ../out && pwd); A='Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36'
sudo apt-get update -qq >/dev/null 2>&1; sudo apt-get install -y -qq poppler-utils tesseract-ocr tesseract-ocr-fra >/dev/null 2>&1; export OMP_THREAD_LIMIT=1
mkdir -p /tmp/bo; cd /tmp/bo; T0=$(date +%s)
cat > work.sh <<'W'
n=$1; O=$2; pdftoppm -r 200 -gray -l 2 -png $n.pdf c$n 2>/dev/null
for f in c$n-*.png; do timeout 60 tesseract $f ${f%.png} -l fra --psm 1 >/dev/null 2>&1; done
cat c$n-*.txt > $n.sum 2>/dev/null; l=$(head -c 400 $n.sum | tr '\n' ' ' | grep -oE '\([^)]*19[0-9]{2}' | head -1)
cp $n.sum $O/s$n.txt
if grep -qiE 'heure *l[ée]g|l.heure (normale|d.[ée]t|en )|avance de l.heure|heure d.hiver|retour [àa] l.heure|modification de l.heure|avanc.e d.une heure|^ *heure|l.heure|heure l' $n.sum; then
  echo "HIT $n $l" >> $O/sum.txt; pdftoppm -r 130 -gray -png $n.pdf p$n 2>/dev/null
  ls p$n-*.png | xargs -P 2 -I{} sh -c 'timeout 60 tesseract {} $(basename {} .png) -l fra --psm 1 >/dev/null 2>&1'
  for t in $(grep -liE 'heure *l[ée]g|soixante minutes|l.heure (normale|d.[ée]t)|avance de l.heure|retour [àa] l.heure' p$n-*.txt); do cp $t $O/; cp ${t%.txt}.png $O/; done
else echo "no $n $l $(wc -c < $n.sum)" >> $O/sum.txt; fi
W
while read y n; do
  [ $(( $(date +%s) - T0 )) -gt 660 ] && { echo "STOP at $n" >> $O/sum.txt; break; }
  c=$(curl -s -m 60 -A "$A" -o $n.pdf -w "%{http_code}" http://www.sgg.gov.ma/BO/bo_fr/$y/bo_${n}_fr.pdf); [ "$c" = 200 ] || { echo "MISS $y $n $c" >> $O/sum.txt; continue; }
  while [ $(jobs -r | wc -l) -ge 4 ]; do sleep .3; done
  bash work.sh $n $O & sleep .7
done < $H/l.txt
wait; echo "end $(( $(date +%s) - T0 ))" >> $O/sum.txt
true
