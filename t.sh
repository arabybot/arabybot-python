H=$PWD; mkdir -p ../out; O=$(cd ../out && pwd); cd /tmp; git clone -q https://github.com/eggert/tz.git; cd tz; git log -1 --format='%h %ci %s'
make -s ZFLAGS='-b fat' TOPDIR=/tmp/old install > $O/old.txt 2>&1; tail -1 $O/old.txt
git -c user.name=a -c user.email=a@example.com am $H/*.patch 2>&1 | cat
make -s ZFLAGS='-b fat' TOPDIR=/tmp/new install > $O/new.txt 2>&1; tail -2 $O/new.txt
for w in old new; do for z in Africa/Algiers Africa/Casablanca Africa/El_Aaiun Asia/Beirut Asia/Damascus; do /tmp/$w/usr/bin/zdump -i -c 1910,2030 /tmp/$w/usr/share/zoneinfo/$z; done > $O/$w.dump; done
diff -u $O/old.dump $O/new.dump > $O/dump.diff; wc -l $O/dump.diff
cd $H; echo "== before"; python3 chk.py /tmp/old/usr/share/zoneinfo | grep -vE '^ok'; echo "== after"; python3 chk.py /tmp/new/usr/share/zoneinfo > $O/chk.txt; grep -vE '^ok' $O/chk.txt
cd /tmp/tz; sudo apt-get install -y -qq gawk tidy libxml2-utils >/dev/null 2>&1; make check > $O/check.txt 2>&1; echo "make check: $?"; tail -5 $O/check.txt
cat $O/dump.diff
true
