for v in 1.9.16 1.10.15; do curl -sSLO https://archive.apache.org/dist/ant/binaries/apache-ant-$v-bin.tar.gz; curl -sSL https://archive.apache.org/dist/ant/binaries/apache-ant-$v-bin.tar.gz.sha512 -o s; [ "$(cut -d' ' -f1 s)" = "$(sha512sum apache-ant-$v-bin.tar.gz | cut -d' ' -f1)" ] && echo "$v checksum ok"; tar xzf apache-ant-$v-bin.tar.gz; done
env | grep JAVA_HOME
export JAVA_HOME=$JAVA_HOME_8_X64 PATH=$PWD/apache-ant-1.10.15/bin:$PATH ANT_HOME=
unset ANT_HOME
ant -version; ant jar 2>&1 | tail -20; unzip -l build/ant-whatsapp.jar
for v in 1.9.16 1.10.15; do for j in $JAVA_HOME_8_X64 $JAVA_HOME_25_X64; do echo "=== ant $v java $j"; JAVA_HOME=$j PATH=$PWD/apache-ant-$v/bin:$j/bin:$PATH python3 tests/test_ant.py 2>&1 | tail -45; done; done
mkdir -p ../out; cp build/ant-whatsapp.jar ../out/
