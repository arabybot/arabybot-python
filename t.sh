H=$PWD; mkdir -p ../out; O=$(cd ../out && pwd); mkdir -p /tmp/j; cd /tmp/j; M=https://repo1.maven.org/maven2
g(){ curl -sfL -o $2 $M/$1 || echo "MISS $1"; }
( docker run -d --name my -e MYSQL_ROOT_PASSWORD=x -e MYSQL_DATABASE=t mysql:8.4; docker run -d --name ma -e MARIADB_ROOT_PASSWORD=x -e MARIADB_DATABASE=t mariadb:11.8; docker run -d --name pg -e POSTGRES_PASSWORD=x postgres:18 ) > /dev/null 2>&1
g com/h2database/h2/2.6.260/h2-2.6.260.jar h2.jar; g com/h2database/h2/2.3.232/h2-2.3.232.jar h2old.jar
g com/ibm/icu/icu4j/79.1/icu4j-79.1.jar icu.jar
for m in core analysis-common queryparser queries sandbox; do g org/apache/lucene/lucene-$m/9.7.0/lucene-$m-9.7.0.jar l-$m.jar; done
export JAVA_TOOL_OPTIONS=-Dfile.encoding=UTF-8; L=$(ls l-*.jar | tr '\n' ':')
java -cp h2.jar:$L $H/T.java 2>&1 | grep -v Picked > $O/a.txt
java -cp h2.jar:icu.jar:$L $H/T.java 2>&1 | grep -v Picked > $O/b.txt
java -cp h2old.jar:$L $H/T.java 2>&1 | grep -v Picked > $O/c.txt
sleep 25; python3 $H/q.py > $O/servers.txt 2>&1
for f in a b c; do echo "#### $f"; grep -vE '^(key|   |fulltext)' $O/$f.txt | cut -c1-420; done
cat $O/servers.txt
true
