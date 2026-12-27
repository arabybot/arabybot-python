sudo apt-get update -qq; sudo apt install -y gnuplot-nox fonts-hosny-amiri 2>&1 | tail -1; mkdir -p am; sed "s/week.dat/..\/week.dat/" amiri.gp > am/a.gp; ( cd am; fc-list | grep -ci plex; gnuplot a.gp )
. ./common.sh; mv am/amiri.png $O/s/; for c in EG SY LB; do sudo locale-gen ar_$c.UTF-8 2>&1 | tail -1; done
for f in week bars right months-EG months-SY months-LB digits rtl; do echo "-- $f"; gnuplot $f.gp 2>&1 | head -4; done
mkdir -p /tmp/w; sed -e "s#cd /home/me/report#cd $PWD#; s#/var/www/html/charts#/tmp/w#; s#^curl.*#python3 show.py x #" send.sh > s2.sh; echo 'ARABYBOT_SEND_KEY=test' > key.env
echo 'import sys,json; print(json.loads(sys.argv[sys.argv.index("-d")+1]))' > show.py; env -i PATH=$PATH sh s2.sh; ls /tmp/w
mv *.png rtl.svg $O/s/; cd $O/s; google-chrome --headless=new --no-sandbox --hide-scrollbars --window-size=800,450 --screenshot=rtl.png file://$PWD/rtl.svg >/dev/null 2>&1; fc-list :lang=ar family | head -5; true
