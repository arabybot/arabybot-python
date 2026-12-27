O=$PWD/../out; export O; mkdir -p $O/s; cd "$(dirname "$0")"
sudo apt-get update -qq > /dev/null 2>&1; sudo apt-get install -y -qq fonts-noto-core > /dev/null 2>&1
docker network create n > /dev/null; docker run -d --name db --network n --network-alias localhost.localdomain -e MARIADB_ROOT_PASSWORD=test mariadb:10.11 > /dev/null 2>&1
docker run -d --name pma --network n -p 127.0.0.1:8080:80 -e PMA_HOST=db -e PMA_USER=root -e PMA_PASSWORD=test phpmyadmin:latest > /dev/null 2>&1
docker run -d --name pma2 --network n -p 127.0.0.1:8081:80 -e PMA_HOST=db -e PMA_USER=shop_user -e PMA_PASSWORD=test phpmyadmin:latest > /dev/null 2>&1
mkdir -p $HOME/w; cp *.mjs $HOME/w/; printf "INSERT INTO w(t) VALUES ('مرحبا');\n" | iconv -t WINDOWS-1256 > $HOME/w/w1256.sql; ( cd $HOME/w; npm init -y > /dev/null; npm i playwright > /dev/null 2>&1; npx playwright install --with-deps chromium > /dev/null 2>&1 )
M="docker exec -i db mariadb -uroot -ptest --default-character-set=utf8mb4"; for i in $(seq 1 40); do $M -e "select 1" > /dev/null 2>&1 && break; sleep 2; done
$M -e "CREATE DATABASE shop CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci; CREATE DATABASE old_site CHARACTER SET latin1; CREATE DATABASE empty_db CHARACTER SET utf8mb4; CREATE TABLE empty_db.w(t varchar(50)); CREATE USER shop_user@'%' IDENTIFIED BY 'test'; GRANT ALL ON shop.* TO shop_user@'%'"
$M shop < shop.sql; $M old_site < old.sql
printf "CREATE TABLE z(a int);\n" | gzip > $HOME/w/z.sql.gz; cd $HOME/w; node steps.mjs > $O/node.txt 2>&1
$M -e "SHOW TABLES FROM shop; SELECT COUNT(*) FROM shop.orders" > $O/db.txt 2>&1
(sudo apt-get install -y -q libreoffice-calc > /dev/null 2>&1; cd $O/s; for f in ods.ods excel-1256.csv; do soffice --headless --convert-to xlsx --outdir conv $f; done; ls -l conv) > $O/lo.txt 2>&1; cat $O/shots.txt $O/db.txt > $O/sum.txt; tail -5 $O/node.txt >> $O/sum.txt; true
