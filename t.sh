export O=$PWD/../out; mkdir -p $O/s
r(){ docker run --rm --entrypoint sh -v $PWD/w:/w -v $O:/o "$2" -c "($3) >/dev/null 2>&1; sh /w/p.sh $1" 2>&1 | grep -vE 'Pull|Download|layer|Digest|Status|Unable to find'; }
A='export DEBIAN_FRONTEND=noninteractive; apt-get update; apt-get install -y imagemagick fontconfig'
r ubuntu2404 ubuntu:24.04 "$A"; r ubuntu2604 ubuntu:26.04 "$A"; r debian12 debian:12 "$A"; r fedora fedora:latest 'dnf install -y ImageMagick fontconfig'; r alpine alpine:latest 'apk add imagemagick imagemagick-pango fontconfig'; true
