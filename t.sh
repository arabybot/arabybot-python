H=$PWD; mkdir -p ../out; O=$(cd ../out && pwd); mkdir -p /tmp/j; cp $H/*.sql /tmp/j/; cd /tmp/j; M=https://repo1.maven.org/maven2
printf "CREATE TABLE n(name VARCHAR(20)); INSERT INTO n VALUES('أحمد');" > names.sql; iconv -f UTF-8 -t WINDOWS-1256 names.sql > names1256.sql
g(){ curl -sfL -o $2 $M/$1 || echo "MISS $1"; }
curl -sf $M/com/h2database/h2/maven-metadata.xml | grep -E 'version>' | tail -6 > $O/sum.txt
g com/h2database/h2/2.6.260/h2-2.6.260.jar h26.jar; g com/h2database/h2/2.3.232/h2-2.3.232.jar h23.jar; g com/h2database/h2/2.2.224/h2-2.2.224.jar h22.jar; g com/h2database/h2/1.4.200/h2-1.4.200.jar h14.jar
g com/ibm/icu/icu4j/79.1/icu4j-79.1.jar icu.jar
for v in h26 h23 h22 h14; do java -cp $v.jar $H/T.java > $O/$v.txt 2>&1; done
java -cp h26.jar:icu.jar $H/T.java > $O/h26icu.txt 2>&1
java -Dfile.encoding=windows-1256 -cp h26.jar $H/T.java > $O/h26cp.txt 2>&1
{ cat $O/h26.txt; for v in h23 h22 h14 h26icu; do echo "######## $v"; diff $O/h26.txt $O/$v.txt; done; echo "#### cp1256"; grep -a 'RUNSCRIPT\|charset' $O/h26cp.txt; } >> $O/sum.txt
true
