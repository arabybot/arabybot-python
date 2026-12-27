export O=$PWD/../out; mkdir -p $O/s; git clone -q --depth 1 --branch v7.5.0 https://github.com/khaled-alshamaa/ar-php w/ar 2>/dev/null; git -C w/ar log -1 --format='ar-php %h %cs'; grep -n 'function utf8Glyphs' -A3 w/ar/src/Arabic.php
r(){ echo; docker run --rm --entrypoint sh -v $PWD/w:/w -v $O:/o "$2" -c "($3) >/tmp/l 2>&1 || tail -3 /tmp/l; P=php; command -v php >/dev/null || P=\$(ls /usr/bin/php8* | head -1); \$P /w/a.php $1" 2>&1 | grep -vE 'Pull|Download|layer|Digest|Status|Unable to find'; }
r ubuntu2404 ubuntu:24.04 'export DEBIAN_FRONTEND=noninteractive; apt-get update; apt-get install -y php-cli php-gd php-imagick php-mbstring'
r alpine alpine:latest 'apk add php84 php84-gd php84-mbstring php84-pecl-imagick'
true
