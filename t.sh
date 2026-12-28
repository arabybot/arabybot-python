H=$PWD; mkdir -p ../out; O=$(cd ../out && pwd); mkdir -p /tmp/j; cd /tmp/j; M=https://repo1.maven.org/maven2
g(){ curl -sfL -o $2 $M/$1 || echo "MISS $1"; }
g com/h2database/h2/2.6.260/h2-2.6.260.jar h2.jar; g com/h2database/h2/2.3.232/h2-2.3.232.jar h2old.jar
V=$(curl -s $M/com/ibm/icu/icu4j/maven-metadata.xml | grep -oE '<release>[^<]+' | cut -c10-); echo "icu4j $V"; g com/ibm/icu/icu4j/$V/icu4j-$V.jar icu.jar
for m in core analysis-common queryparser queries sandbox; do g org/apache/lucene/lucene-$m/9.7.0/lucene-$m-9.7.0.jar l-$m.jar; done; ls -la
export JAVA_TOOL_OPTIONS=-Dfile.encoding=UTF-8; java -version 2>&1 | tail -1; L=$(ls l-*.jar | tr '\n' ':')
echo "##### 2.6.260 without icu4j"; java -cp h2.jar:$L $H/T.java 2>&1 | grep -v Picked
echo "##### 2.6.260 with icu4j"; java -cp h2.jar:icu.jar:$L $H/T.java 2>&1 | grep -v Picked
echo "##### 2.3.232 without icu4j"; java -cp h2old.jar:$L $H/T.java 2>&1 | grep -v Picked | head -60
true
