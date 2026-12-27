export O=$PWD/../out; mkdir -p $O/s; git clone -q --depth 1 https://github.com/khaled-alshamaa/ar-php w/ar 2>&1 | tail -1; git -C w/ar log -1 --format='ar-php %h %cs'; ls w/ar/src | head
r(){ echo; docker run --rm --entrypoint sh -v $PWD/w:/w -v $O:/o "$2" -c "($3) >/tmp/l 2>&1 || tail -3 /tmp/l; mkdir -p /usr/share/fonts/plex; cp /w/IBM*.ttf /usr/share/fonts/plex/; fc-cache -f 2>/dev/null; P=php; command -v php >/dev/null || P=\$(ls /usr/bin/php8* | head -1); \$P /w/a.php $1; ldconfig -p 2>/dev/null | grep -E 'libgd.so|libraqm' | awk '{print \"  lib\",\$1}'" 2>&1 | grep -vE 'Pull|Download|layer|Digest|Status|Unable to find'; }
A='export DEBIAN_FRONTEND=noninteractive; apt-get update; apt-get install -y php-cli php-gd php-imagick php-mbstring fontconfig'
r ubuntu2204 ubuntu:22.04 "$A"; r ubuntu2404 ubuntu:24.04 "$A"; r ubuntu2604 ubuntu:26.04 "$A"; r debian12 debian:12 "$A"; r debian13 debian:13 "$A"
r fedora fedora:latest 'dnf install -y php-cli php-gd php-mbstring fontconfig; dnf install -y php-pecl-imagick-im7 || dnf install -y php-pecl-imagick; true'
r alpine alpine:latest 'apk add php84 php84-gd php84-mbstring php84-pecl-imagick imagemagick-pango fontconfig'
r docker php:8.5-cli 'apt-get update; apt-get install -y libfreetype-dev libpng-dev libmagickwand-dev fontconfig; docker-php-ext-configure gd --with-freetype; docker-php-ext-install gd; pecl install imagick; docker-php-ext-enable imagick'
r alma9 almalinux:9 'dnf install -y epel-release; dnf install -y php-cli php-gd php-mbstring fontconfig; dnf install -y php-pecl-imagick; true'
ls $O/s | wc -l; true
