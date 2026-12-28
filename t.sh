mkdir -p ../out; unzip -q pbx-missed-call-1.0.0.zip; cd pbx-missed-call-1.0.0; ls -l arabybot-missed-call
docker run -v "$PWD:/src:ro" ubuntu:24.04 sh /src/tests/asterisk.sh 2>&1 | tail -20
docker run -v "$PWD:/src:ro" debian:13 sh /src/tests/kamailio.sh 2>&1 | tail -16
docker run -v "$PWD:/src:ro" debian:13 sh -c 'apt-get update -qq >/dev/null; apt-get install -y -qq curl openssl python3 ca-certificates bsdutils shellcheck >/dev/null 2>&1; shellcheck -S warning /src/arabybot-missed-call; sh /src/tests/setup.sh; sh /src/tests/script.sh' 2>&1 | tail -34
true
