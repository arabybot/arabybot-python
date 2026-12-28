mkdir -p ../out pkgs; unzip -q contact-form-whatsapp-1.0.0.zip -d pkgs; P=$PWD/pkgs/contact-form-whatsapp
for v in 7.4 8.0 8.1 8.2 8.3 8.4 8.5; do
  docker run --name cfw$v -v "$P:/pkg:ro" php:$v-cli php /pkg/tests/run.php > ../out/r$v.txt 2>/dev/null
  echo "$v: $(tail -1 ../out/r$v.txt) ($(grep -c '^ok' ../out/r$v.txt) ok)" | tee -a ../out/sum.txt
  grep '^WRONG' ../out/r$v.txt | tee -a ../out/sum.txt
done
true
