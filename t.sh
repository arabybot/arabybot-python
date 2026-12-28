mkdir -p ../out; O=$(cd ../out && pwd); A='Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36'
sudo apt-get update -qq >/dev/null 2>&1; sudo apt-get install -y -qq poppler-utils tesseract-ocr tesseract-ocr-fra >/dev/null 2>&1; echo "tools $(which pdftoppm) $(which tesseract)" > $O/sum.txt
mkdir -p /tmp/bo; cd /tmp/bo
g(){ curl -s -m 60 -A "$A" -o $2.pdf -w "%{http_code} %{size_download} $1 $2\n" http://www.sgg.gov.ma/BO/bo_fr/$1/bo_$2_fr.pdf >> $O/sum.txt; }
# known issues: find the pages headed "Heure legale"
for x in 1967:2854 1967:2864 1967:2865 1967:2866 1974:3216 1974:3227 1976:3312 1976:3313 1976:3314 1976:3326 1976:3327 1977:3364 1977:3365 1977:3366 1977:3386 1977:3387 1977:3388 1978:3422 1978:3431 1979:3470 1979:3471 1984:3725 1986:3855 1989:3997; do y=${x%%:*}; n=${x##*:}; g $y $n; sleep 1
  [ -s $n.pdf ] || continue
  pdftoppm -r 150 -gray -png $n.pdf p$n 2>/dev/null
  for f in p$n-*.png; do timeout 60 tesseract $f ${f%.png} -l fra --psm 1 >/dev/null 2>&1; done
  grep -liE 'heure l[ée]gale|minutes à l.heure|soixante minutes' p$n-*.txt 2>/dev/null | while read t; do b=${t%.txt}; echo "HIT $n $b" >> $O/sum.txt; pdftoppm -v 2>/dev/null; convert $b.png -resize 1100x -colors 16 $O/$b.png 2>/dev/null || cp $b.png $O/; cp $t $O/; done
done
true
