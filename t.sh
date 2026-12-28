H=$PWD; mkdir -p ../out; O=$(cd ../out && pwd)
A='Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36'
echo "== links from here"
while read u; do c=$(curl -sL -m 25 -A "$A" -o /dev/null -w "%{http_code} %{errormsg}" "$u"); case "$c" in 200*) ;; *) echo "$c <- $u";; esac; done < bashlinks.txt
curl -sL -m 25 -A "$A" http://www.pcwdld.com/the-gnu-bourne-again-shell | grep -oE '<title>[^<]*' | head -1
echo "== versions"
for i in almalinux:8 almalinux:9 almalinux:10 ubuntu:22.04 ubuntu:24.04 ubuntu:26.04 debian:12 debian:13 debian:testing fedora:latest opensuse/tumbleweed archlinux:latest amazonlinux:2023 alpine:latest; do
  v=$(timeout 90 docker run --rm $i sh -c 'command -v bash >/dev/null || apk add -q bash 2>/dev/null; . /etc/os-release; echo "$PRETTY_NAME | $(bash -c "echo \$BASH_VERSION")"' 2>&1 | tail -1); echo "$i | $v"
done
cat > /tmp/run.sh <<'E'
export DEBIAN_FRONTEND=noninteractive
( apt-get update -qq && apt-get install -y -qq locales && sed -i 's/# *\(ar_EG.UTF-8\|en_US.UTF-8\)/\1/' /etc/locale.gen && locale-gen ) >/dev/null 2>&1
echo "######## $(bash -c 'echo $BASH_VERSION')"
for l in C C.UTF-8 ar_EG.UTF-8 en_US.UTF-8; do echo "---- $l"; LC_ALL=$l bash /h/ar.sh 2>&1; done
E
for i in ubuntu:22.04 ubuntu:24.04 ubuntu:26.04; do docker run --rm -v $H:/h -v /tmp/run.sh:/run.sh $i bash /run.sh > $O/ar-${i#*:}.txt 2>&1; done
docker run --rm -v $H:/h almalinux:8 sh -c 'dnf -q -y install glibc-langpack-ar glibc-langpack-en diffutils >/dev/null 2>&1; echo "######## $(bash -c "echo \$BASH_VERSION")"; for l in C C.UTF-8 ar_EG.UTF-8 en_US.UTF-8; do echo "---- $l"; LC_ALL=$l bash /h/ar.sh 2>&1; done' > $O/ar-alma8.txt 2>&1
for f in $O/ar-alma8.txt $O/ar-24.04.txt $O/ar-26.04.txt; do echo "=== $f"; cat $f; done
true
