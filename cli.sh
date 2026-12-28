export DEBIAN_FRONTEND=noninteractive LC_ALL=C.UTF-8
apt-get update -qq >/dev/null 2>&1
apt-get install -y -qq bacula-fd mariadb-server procps openssl >/tmp/apt.log 2>&1; echo "client install exit $?"
( mariadbd-safe >/dev/null 2>&1 & ); sleep 6
mariadb -e "create database shop; use shop; create table t(id int primary key, name varchar(50)) default charset utf8mb4; insert into t values(1,'قميص أزرق'),(2,'حذاء');" && echo db ok
mkdir -p /var/www/site/uploads /var/www/site/old
cd /var/www/site; echo 'v1 index PLAINMARKER-7731' > index.html; echo 'فاتورة رقم 7' > 'uploads/فاتورة يناير.txt'; echo 'delete me' > uploads/deleted.txt; echo 'rename me' > uploads/before.txt
head -c 3000000 /dev/urandom > uploads/photo.jpg; ln -s ../index.html uploads/link.html; chown -R www-data:www-data /var/www/site; chmod 640 uploads/before.txt
touch -d '2024-01-05' /var/www/site/old
mkdir -p /root/stage/archive; echo 'old report 2019' > '/root/stage/archive/تقرير 2019.txt'; touch -d '2019-03-01' '/root/stage/archive/تقرير 2019.txt'
cat > /usr/local/sbin/db-dump.sh <<'D'
#!/bin/sh
set -e
umask 077
mkdir -p /var/backups/db
mariadb-dump --single-transaction --routines --databases shop > /var/backups/db/shop.sql.new
mv /var/backups/db/shop.sql.new /var/backups/db/shop.sql
D
chmod 755 /usr/local/sbin/db-dump.sh
