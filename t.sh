. ./common.sh; sudo apt-get update -qq; sudo apt-get install -y -qq gnuplot-nox >/dev/null 2>&1; sudo apt-get install -y -qq poppler-utils >/dev/null 2>&1
echo "-- without the locale"; gnuplot noloc.gp 2>&1 | head -4; sudo locale-gen ar_EG.UTF-8 2>&1 | tail -1
for f in week bars right months digits svg0 svg1 lat0 lat1 pdf gd nofont; do echo "-- $f"; gnuplot $f.gp 2>&1 | head -4; done
echo "-- LC_ALL=C"; LC_ALL=C gnuplot noenc.gp 2>&1 | head; LC_ALL=C gnuplot enc.gp 2>&1 | head; env -i PATH=$PATH gnuplot week.gp 2>&1 | head -3
gnuplot --version; gnuplot -e 'show version long' 2>&1 | head -30 | grep -iE 'pango|cairo|libgd|term'; mv *.png *.svg *.pdf $O/s/; cd $O/s; pdftoppm -r 90 -png week.pdf pdf; pdffonts week.pdf; for f in svg0 svg1; do google-chrome --headless=new --no-sandbox --hide-scrollbars --window-size=800,450 --screenshot=$f.png file://$PWD/$f.svg >/dev/null 2>&1; done; ls | tr '\n' ' '; true
