H=$PWD; mkdir -p ../out; O=$(cd ../out && pwd); mkdir -p /tmp/j; cp $H/*.sql /tmp/j/; cd /tmp/j; M=https://repo1.maven.org/maven2
docker run -d --name pg -e POSTGRES_PASSWORD=x -p 5432:5432 postgres:18 > /dev/null 2>&1
printf "CREATE TABLE n(name VARCHAR(60)); INSERT INTO n VALUES('أحمد');" > names.sql
g(){ curl -sfL -o $2 $M/$1 || echo "MISS $1"; }
g com/h2database/h2/2.6.260/h2-2.6.260.jar h2.jar
J17=$JAVA_HOME_17_X64/bin; $J17/javac -encoding UTF-8 -cp h2.jar -d cls $H/B.java
{ echo "### B jdk"; java -cp h2.jar:cls B; echo "### B jre"; docker run --rm -v /tmp/j:/j -w /j -e LANG=C.UTF-8 eclipse-temurin:21-jre java -cp h2.jar:cls B; } > $O/b.txt 2>&1
cp -r $H/app /tmp/app; cd /tmp/app; ( mvn -B -q test > $O/h2.log 2>&1; echo "exit $?" >> $O/h2.log )
( SPRING_DATASOURCE_URL=jdbc:postgresql://localhost:5432/postgres SPRING_DATASOURCE_USERNAME=postgres SPRING_DATASOURCE_PASSWORD=x mvn -B -q test > $O/pg.log 2>&1; echo "exit $?" >> $O/pg.log )
CP=$(find ~/.m2 -name 'spring-core-*.jar' -o -name 'spring-jdbc-*.jar' -o -name 'spring-tx-*.jar' -o -name 'spring-beans-*.jar' -o -name 'commons-logging-*.jar' -o -name 'jspecify-*.jar' | tr '\n' ':'); cd /tmp/j
$J17/javac -encoding UTF-8 -cp h2.jar:$CP -d cls $H/S.java > $O/s.txt 2>&1
for e in windows-1252 windows-1256 UTF-8; do $J17/java -Dfile.encoding=$e -cp h2.jar:cls:$CP S; done >> $O/s.txt 2>&1
java -cp h2.jar:cls:$CP S >> $O/s.txt 2>&1
{ cat $O/b.txt $O/s.txt; for f in h2 pg; do echo "### $f"; grep -aE 'RAN ON|KEY |Tests run|ERROR|exit|Caused' $O/$f.log | cut -c1-330 | head -40; done; } > $O/sum.txt
true
