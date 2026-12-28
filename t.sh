for v in 1.9.16 1.10.18; do curl -sSLO https://archive.apache.org/dist/ant/binaries/apache-ant-$v-bin.tar.gz; curl -sSL https://archive.apache.org/dist/ant/binaries/apache-ant-$v-bin.tar.gz.sha512 -o s; [ "$(cut -d' ' -f1 s)" = "$(sha512sum apache-ant-$v-bin.tar.gz | cut -d' ' -f1)" ] && echo "$v checksum ok"; tar xzf apache-ant-$v-bin.tar.gz; done
unset ANT_HOME
env | grep "^JAVA_HOME"
J8=$JAVA_HOME_8_X64; [ -d "$J8" ] || { sudo apt-get update -qq > /dev/null 2>&1; sudo apt-get install -y -qq openjdk-8-jdk-headless > /dev/null 2>&1; J8=$(ls -d /usr/lib/jvm/java-8-openjdk-* | head -1); }
$J8/bin/java -version 2>&1 | head -1
export JAVA_HOME=$J8
PATH=$PWD/apache-ant-1.9.16/bin:$J8/bin:$PATH ant jar 2>&1 | tail -25; unzip -l build/ant-cpanel.jar
for k in 1 2 3 4; do for v in 1.9.16; do j=$JAVA_HOME_25_X64; echo "=== $k ant $v java $j"; [ $k = 3 ] && rm -rf ~/.m2 ~/.gradle; JAVA_HOME=$j PATH=$PWD/apache-ant-$v/bin:$j/bin:$PATH python3 tests/test_ant.py > o.txt 2>&1; grep -E "FAIL|ERROR|Ran|^OK|^\[" o.txt; grep -q "^OK" o.txt || cat o.txt | tail -120; done; done
mkdir -p ../out; cp build/ant-cpanel.jar ../out/
exit 0
