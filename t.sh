O=$PWD/../out; mkdir -p $O; cd "$(dirname "$0")"
chk(){ r=$(curl -skL -m 25 -A 'Mozilla/5.0 (X11; Linux x86_64) link-check' -o /tmp/p$$-$BASHPID -w '%{http_code} %{url_effective}' "$1" 2>/dev/null); t=$(grep -aoiE '<title[^>]*>[^<]*' /tmp/p$$-$BASHPID | head -1 | cut -c1-90 | tr '\n' ' '); echo "$r | $1 | $t"; }
export -f chk; tr -d '\r' < links.txt | xargs -P 8 -d '\n' -I{} bash -c 'chk "$1"' _ {} > $O/sum.txt 2>&1; true
