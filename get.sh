g() { echo "$1 -> $(curl -s -o /tmp/b -D /tmp/h -w '%{http_code} %{redirect_url}' --compressed -H 'Accept-Encoding: gzip' "http://localhost$1") | $(grep -iE '^(cache-control|content-encoding|x-robots-tag|x-own|content-type)' /tmp/h | tr -d '\r' | tr '\n' ';') | $(head -c 4000 /tmp/b | grep -o '<title>[^<]*' | head -1)"; }
for u in "$@"; do g "$u"; done
