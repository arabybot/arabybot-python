O=$PWD/../out; mkdir -p $O/s; cd "$(dirname "$0")"
( sudo apt-get update -qq; sudo apt-get install -y -qq php-cli gnupg ) > /dev/null 2>&1
bash one.sh host > $O/s/host.txt 2>&1
docker run --rm -v $PWD:/w -w /w debian:13 bash -c 'apt-get update -qq >/dev/null 2>&1; apt-get install -y -qq php-cli gnupg >/dev/null 2>&1; bash one.sh debian13' > $O/s/debian13.txt 2>&1
docker run --rm -v $PWD:/w -w /w almalinux:8 bash -c 'dnf -q -y module enable php:8.2 >/dev/null 2>&1; dnf -q -y install php-cli gnupg2 diffutils findutils >/dev/null 2>&1; bash one.sh alma8' > $O/s/alma8.txt 2>&1
docker run --rm -v $PWD:/w -w /w fedora:latest bash -c 'dnf -q -y install php-cli gnupg2 diffutils findutils gawk >/dev/null 2>&1; bash one.sh fedora' > $O/s/fedora.txt 2>&1
wc -l $O/s/*.txt > $O/sum.txt; grep -c FAIL $O/s/*.txt >> $O/sum.txt
true
