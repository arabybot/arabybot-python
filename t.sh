export JAVA_HOME=$JAVA_HOME_21_X64 PATH=$JAVA_HOME_21_X64/bin:$PATH
sudo apt-get -qq update > /dev/null 2>&1; sudo apt-get -qq install -y xvfb libgtk-3-0t64 > /dev/null 2>&1
curl -sL -o e.tgz https://archive.eclipse.org/eclipse/downloads/drops4/R-4.26-202211231800/eclipse-platform-4.26-linux-gtk-x86_64.tar.gz; tar xzf e.tgz 2>/dev/null
D="xvfb-run -a eclipse/eclipse -nosplash -consolelog -application org.eclipse.equinox.p2.director"
while read site feature; do
  echo "===== $site"
  timeout 200 $D -repository $site -list 2>&1 | grep -E "^com\.|rror|No repo" | head
  timeout 300 $D -repository $site -installIU $feature 2>&1 | grep -vE "WARNING|dbind" | tail -5
  export JAVA_HOME=$JAVA_HOME_25_X64; o=$PATH; export PATH=$JAVA_HOME/bin:$PATH
  echo "--- into a new Eclipse 2026-12"
  timeout 400 $D -vm $JAVA_HOME/bin/java -repository https://download.eclipse.org/releases/2026-12/,https://download.eclipse.org/eclipse/updates/4.42/,$site -installIU org.eclipse.platform.ide,$feature -destination $PWD/new-$feature -profile P -p2.os linux -p2.ws gtk -p2.arch x86_64 -roaming 2>&1 | grep -vE "WARNING|dbind" | tail -5
  grep -hE "^!MESSAGE" eclipse/configuration/*.log 2>/dev/null | sort | uniq -c | sort -rn | cut -c1-200 | head -6; rm -f eclipse/configuration/*.log
  ls new-$feature/plugins 2>/dev/null | grep -E "araby|org.eclipse.platform_"
  export PATH=$o JAVA_HOME=$JAVA_HOME_21_X64
done < sites
ls eclipse/plugins | grep araby
timeout 100 $D -listInstalledRoots 2>&1 | grep araby
exit 0
