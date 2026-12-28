H=$PWD; mkdir -p ../out; O=$(cd ../out && pwd); mkdir -p /tmp/w; cd /tmp/w
docker run -d --name pg14 -e POSTGRES_PASSWORD=x -p 5414:5432 postgres:14 > /dev/null 2>&1; docker run -d --name pg18 -e POSTGRES_PASSWORD=x -p 5418:5432 postgres:18 > /dev/null 2>&1
unzip -q $H/arabic-search-spring-boot.zip; cp -r arabic-search-spring-boot v2; cd arabic-search-spring-boot
mvn -B test > $O/h2.log 2>&1; echo "exit $?" >> $O/h2.log
for v in 14 18; do SPRING_DATASOURCE_URL=jdbc:postgresql://localhost:54$v/postgres SPRING_DATASOURCE_USERNAME=postgres SPRING_DATASOURCE_PASSWORD=x mvn -B test > $O/pg$v.log 2>&1; echo "exit $?" >> $O/pg$v.log; done
cd ../v2; cp $H/v2/*.sql src/main/resources/; cp $H/v2/DataSqlTest.java src/test/java/com/example/arabicsearch/; mv src/test/java/com/example/arabicsearch/ArabicSearchTest.java /tmp/w/; printf "spring.flyway.enabled=false\nspring.jpa.hibernate.ddl-auto=none\n" > src/main/resources/application.properties
export JAVA_HOME=$JAVA_HOME_17_X64
mvn -B test -DargLine=-Dfile.encoding=windows-1252 > $O/d1.log 2>&1
SPRING_SQL_INIT_ENCODING=UTF-8 mvn -B test -DargLine=-Dfile.encoding=windows-1252 > $O/d2.log 2>&1
for f in h2 pg14 pg18 d1 d2; do echo "### $f"; grep -aE 'Tests run|Database:|DATA.SQL|ERROR|exit|Migrating|PostgreSQL [0-9]' $O/$f.log | cut -c1-260 | head -14; done > $O/sum.txt
true
