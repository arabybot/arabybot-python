mkdir -p ../out; W=$PWD
for i in debian:13 debian:sid; do echo "== kamailio on $i"; docker run -v $W/src:/src:ro -v $W:/t:ro $i sh /t/kam.sh 2>&1 | tail -45; done
echo "== kamailio's own packages"; docker run ubuntu:24.04 sh -c 'apt-get update -qq >/dev/null; apt-get install -y -qq curl gpg ca-certificates >/dev/null 2>&1; curl -sL https://deb.kamailio.org/kamailiodebkey.gpg | gpg --dearmor -o /usr/share/keyrings/k.gpg; echo "deb [signed-by=/usr/share/keyrings/k.gpg] https://deb.kamailio.org/kamailio60 noble main" > /etc/apt/sources.list.d/k.list; apt-get update 2>&1 | tail -2; apt-cache search kamailio | grep -i http; apt-cache policy kamailio | head -4' 2>&1 | tail -9
true
