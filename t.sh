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
cd ..; curl -sL -o e.tgz "https://www.eclipse.org/downloads/download.php?file=/eclipse/downloads/drops4/$(curl -s https://download.eclipse.org/eclipse/downloads/ | grep -oE 'R-4\.[0-9]+-[0-9]+' | sort -V | tail -1)/eclipse-platform-$(curl -s https://download.eclipse.org/eclipse/downloads/ | grep -oE 'R-4\.[0-9]+-[0-9]+' | sort -V | tail -1 | cut -d- -f2)-linux-gtk-x86_64.tar.gz&r=1"
ls -la e.tgz; tar xzf e.tgz 2>&1 | tail -1; for b in https://download.eclipse.org/technology/babel/update-site/latest/ https://download.eclipse.org/technology/babel/update-site/R0.20.0/2022-12/; do echo "babel $b"; timeout 200 xvfb-run -a eclipse/eclipse -nosplash -application org.eclipse.equinox.p2.director -repository $b -list 2>&1 | grep -E "_ar[.=]|Problem|No repo" | head -12; done
exit 0
