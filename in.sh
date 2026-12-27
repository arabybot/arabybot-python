cat /etc/slackware-version
for N in araby-pixel-font rack-kufi-font; do
  echo "######## $N"; mkdir -p /b/$N; cp -r /work/$N/. /b/$N/; cd /b/$N; . ./$N.info
  wget -q "$DOWNLOAD"; echo "$MD5SUM  $(ls *.zip)" | md5sum -c
  OUTPUT=/out ./$N.SlackBuild > /out/$N-build.log 2>&1; echo "build exit $?"
  tar tzvf /out/$N-*.tgz; /sbin/installpkg /out/$N-*.tgz | tail -14
  fc-list | grep -iE 'araby|rack'; grep -iE 'araby|rack' /usr/share/fonts/TTF/fonts.dir | head -3
done
cd /out
which pango-view hb-view convert
printf 'مرحبا بالعالم\nHello 123 ٤٥٦' > /tmp/x.txt
pango-view --no-display --font='Araby Pixel 36' --dpi=96 -o /out/ap.png /tmp/x.txt; echo "ap $?"
pango-view --no-display --font='Rack Kufi 48' --dpi=96 -o /out/rk.png /tmp/x.txt; echo "rk $?"
for N in araby-pixel-font rack-kufi-font; do /sbin/removepkg $N > /dev/null; done; fc-list | grep -ciE 'araby|rack kufi'; ls /usr/share/fonts/TTF | grep -iE 'araby|rack'; ls /usr/doc | grep -iE 'araby|rack-kufi'
