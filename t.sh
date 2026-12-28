mkdir -p ../out
IMG=artifacts.software-univention.de/nubus/images/keycloak:26.8.3-nubus1
export JAVA_HOME=$JAVA_HOME_21_X64; export PATH=$JAVA_HOME/bin:$PATH
docker pull -q $IMG
timeout 780 mvn -q --batch-mode --no-transfer-progress verify -Dnubus.image=$IMG > mvn.log 2>&1; echo "mvn exit $?"
grep -E 'Tests run|ERROR|FAIL|ROW|expected' mvn.log | cut -c1-300 | head -60
cat target/failsafe-reports/*Nubus*.txt | grep -vE 'script|<link|^\s*$|org.junit|jdk.internal' | cut -c1-260 | head -90
cp target/pages/* ../out/ 2>/dev/null; ls target/pages
true
