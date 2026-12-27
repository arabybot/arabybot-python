O=$PWD/../out; export O; mkdir -p $O/s; cd "$(dirname "$0")"
sudo apt-get update -qq > /dev/null 2>&1; sudo apt-get install -y -qq fonts-noto-core mariadb-client > /dev/null 2>&1
docker network create n > /dev/null; docker run -d --name db --network n -p 127.0.0.1:3306:3306 -e MARIADB_ROOT_PASSWORD=test mariadb:10.11 > /dev/null 2>&1
docker run -d --name pma --network n -p 127.0.0.1:8080:80 -e PMA_HOST=db -e PMA_USER=root -e PMA_PASSWORD=test phpmyadmin:latest > /dev/null 2>&1
mkdir -p $HOME/w; cp *.mjs $HOME/w/; ( cd $HOME/w; npm init -y > /dev/null; npm i playwright > /dev/null 2>&1; npx playwright install --with-deps chromium > /dev/null 2>&1 )
M="docker exec -i db mariadb -uroot -ptest --default-character-set=utf8mb4"; for i in $(seq 1 40); do $M -e "select 1" > /dev/null 2>&1 && break; sleep 2; done
$M -e "CREATE DATABASE shop CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci; CREATE DATABASE old_site" ; $M shop < shop.sql; $M old_site < old.sql
{ docker exec pma php -v | head -1; docker exec pma sh -c 'grep -m1 -i "version" /var/www/html/README; ls /var/www/html/locale | grep -i ar; php -i | grep -E "^(upload_max_filesize|post_max_size|memory_limit|max_execution_time)"'; } > $O/ver.txt 2>&1
docker exec -i db mariadb -uroot -ptest -e "CREATE DATABASE empty_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci" ; bash enc.sh > $O/enc.txt 2>&1; cp enc.sh $HOME/w/; cd $HOME/w; node test.mjs > $O/node2.txt 2>&1; node shot.mjs > $O/node.txt 2>&1
cat $O/ver.txt $O/shots.txt > $O/sum.txt; tail -5 $O/node.txt >> $O/sum.txt; ls $O/s | wc -l >> $O/sum.txt
true
