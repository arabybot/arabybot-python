mkdir -p ../out; O=$(cd ../out && pwd); H=$(pwd); cd /tmp
git clone -q https://github.com/eggert/tz.git a; git clone -q a b; cd b; git apply --check $H/egypt.patch && git apply $H/egypt.patch && echo "patch applies to $(git log -1 --format=%h)" > $O/sum.txt
sudo apt-get install -y gawk >/dev/null 2>&1
for d in a b; do ( cd /tmp/$d; make TOPDIR=/tmp/i$d install > $O/make-$d.log 2>&1; echo "$d install $?" >> $O/sum.txt; ./zdump -i -c 1970,1997 /tmp/i$d/usr/share/zoneinfo/Africa/Cairo > $O/$d.txt ); done
cd /tmp/b; make CURL=: check > $O/check.log 2>&1; echo "make check $?" >> $O/sum.txt; tail -5 $O/check.log >> $O/sum.txt
cat $O/b.txt >> $O/sum.txt; echo ==== >> $O/sum.txt; diff $O/a.txt $O/b.txt >> $O/sum.txt
diff <(cd /tmp/ia/usr/share/zoneinfo; find . -type f -exec md5sum {} + | sort -k2) <(cd /tmp/ib/usr/share/zoneinfo; find . -type f -exec md5sum {} + | sort -k2) | grep '^>' | awk '{print "changed file",$3}' >> $O/sum.txt
true
