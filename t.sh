mkdir -p ../out
for v in 7.4 8.0 8.1 8.5; do
  docker run --name cfw$v -v "$PWD/pkg:/pkg:ro" php:$v-cli php -d memory_limit=256M /pkg/tests/run.php > ../out/r$v.txt 2>&1
  grep -vE '^(ok|--)' ../out/r$v.txt | tail -5 | sed "s/^/$v: /" | tee -a ../out/sum.txt
done
true
