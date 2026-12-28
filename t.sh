export JAVA_HOME=$JAVA_HOME_21_X64 PATH=$JAVA_HOME_21_X64/bin:$PATH
sudo apt-get -qq update > /dev/null 2>&1; sudo apt-get -qq install -y xvfb openbox imagemagick libgtk-3-0t64 fonts-noto-core > /dev/null 2>&1
mvn -v | head -3
cd plug
for r in $(cat ../releases); do
  echo "===== Eclipse $r"; j=17; export JAVA_HOME=$JAVA_HOME_21_X64; [ $r = 2026-12 ] && j=25 && export JAVA_HOME=$JAVA_HOME_25_X64; export PATH=$JAVA_HOME/bin:$PATH
  timeout 420 xvfb-run -a -s "-screen 0 1280x800x24" bash -c "openbox & sleep 1; mvn -B -ntp clean verify -Declipse.release=$r -Declipse.java=JavaSE-$j" > ../log-$r 2>&1; echo "exit $?"
  grep -E "Tests run|ERROR|FAIL|BUILD|expected|matches in|match in" ../log-$r | cut -c1-260 | head -60
  mkdir -p ../../out/$r; cp -r *.tests/target/shots ../../out/$r/ 2>/dev/null; cp -r *.site/target/repository ../../out/$r/repo
  tail -c 60000 ../log-$r > ../../out/$r/log
done
exit 0
