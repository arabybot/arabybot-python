mkdir -p ../out; W=$PWD
for i in ubuntu:24.04 rockylinux:8 alpine:3; do echo "== script on $i"
 case $i in rocky*) P='dnf -q -y install curl openssl python3 ca-certificates util-linux >/dev/null 2>&1; mkdir -p /usr/local/share/ca-certificates';; alpine*) P='apk add -q curl openssl python3 ca-certificates';; *) P='apt-get update -qq >/dev/null; apt-get install -y -qq curl openssl python3 ca-certificates bsdutils >/dev/null 2>&1';; esac
 docker run -v $W/src:/src:ro $i sh -c "$P; sh /src/tests/setup.sh; if [ -d /etc/pki/ca-trust/source/anchors ]; then cp /tmp/ca.crt /etc/pki/ca-trust/source/anchors/; update-ca-trust; fi; sh /src/tests/script.sh" 2>&1 | tail -40
done
for i in debian:11 ubuntu:22.04 ubuntu:24.04; do echo "== asterisk on $i"; docker run -v $W/src:/src:ro -v $W:/t:ro $i sh /t/ast.sh 2>&1 | tail -45; done
for i in debian:12 ubuntu:24.04; do echo "== kamailio on $i"; docker run -v $W/src:/src:ro -v $W:/t:ro $i sh /t/kam.sh 2>&1 | tail -40; done
true
