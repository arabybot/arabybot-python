mkdir -p ../out; W=$PWD
for i in rockylinux:8 alpine:3; do echo "== script on $i"
 case $i in rocky*) P='dnf -q -y install curl openssl python3 ca-certificates util-linux >/dev/null 2>&1';; alpine*) P='apk add -q curl openssl python3 ca-certificates';; esac
 docker run -v $W/src:/src:ro $i sh -c "$P; sh /src/tests/setup.sh; cat /tmp/api.err; sh /src/tests/script.sh" 2>&1 | tail -33
done
for i in debian:13 debian:sid; do echo "== kamailio on $i"; docker run -v $W/src:/src:ro -v $W:/t:ro $i sh /t/kam.sh 2>&1 | tail -40; done
for i in debian:sid; do echo "== asterisk on $i"; docker run -v $W/src:/src:ro -v $W:/t:ro $i sh /t/ast.sh 2>&1 | tail -35; done
true
