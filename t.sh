cd "$(dirname "$0")"; mkdir -p ../out
cat > one.sh <<'X'
u=$1; UA='Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36'
f=$(mktemp); r=$(curl -sL -m 30 -A "$UA" -o $f -w "%{http_code} %{url_effective} %{errormsg}" "$u"); echo "$u => $r | $(grep -oiE '<title>[^<]*' $f | head -1 | cut -c8-80)"
X
xargs -P 8 -L 1 bash one.sh < links.txt > ../out/links.txt 2>&1
true
