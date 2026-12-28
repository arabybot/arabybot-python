export JAVA_HOME=$JAVA_HOME_21_X64 PATH=$JAVA_HOME_21_X64/bin:$PATH
sudo apt-get -qq update > /dev/null 2>&1; sudo apt-get -qq install -y xvfb openbox imagemagick libgtk-3-0t64 fonts-noto-core > /dev/null 2>&1
mvn -v | head -3
cd plug
for r in $(cat ../releases); do
  echo "===== Eclipse $r"
  timeout 420 xvfb-run -a -s "-screen 0 1280x800x24" bash -c "openbox & sleep 1; mvn -B -ntp clean verify -Declipse.release=$r" > ../log-$r 2>&1; echo "exit $?"
  grep -E "FACT|Tests run|ERROR|FAIL|BUILD|expected|matches in|match in" ../log-$r | cut -c1-260 | head -200
  mkdir -p ../../out/$r; cp -r *.tests/target/shots ../../out/$r/ 2>/dev/null; cp -r *.site/target/repository ../../out/$r/repo
  tail -c 60000 ../log-$r > ../../out/$r/log
done
cd ..; curl -sL -o e.tgz https://archive.eclipse.org/eclipse/downloads/drops4/R-4.26-202211231800/eclipse-platform-4.26-linux-gtk-x86_64.tar.gz; tar xzf e.tgz; ls eclipse | head -3
timeout 300 xvfb-run -a eclipse/eclipse -nosplash -application org.eclipse.equinox.p2.director -repository https://download.eclipse.org/technology/babel/update-site/latest/ -installIU org.eclipse.babel.nls_eclipse_ar.feature.group 2>&1 | tail -4
mkdir -p ../out/shots; cat > look.sh <<'X'
openbox &
eclipse/eclipse -nosplash -nl ar -data w1 & p=$!
sleep 45; import -window root ../out/shots/ar.png; kill $p; sleep 3
eclipse/eclipse -nosplash -nl ar -dir rtl -data w2 & p=$!
sleep 35; import -window root ../out/shots/ar-rtl.png; kill $p
X
timeout 200 xvfb-run -a -s "-screen 0 1280x800x24" bash look.sh 2>&1 | tail -3
exit 0
