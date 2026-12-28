UA='Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/142 Safari/537.36'
curl -sL -m 40 -A "$UA" https://www.angelcode.com/products/bmfont/ -o p.html; cp p.html ../out/bmfont.html
grep -oiE 'href="?[^" >]+' p.html | sed -E 's/href="?//I' | grep -E '^https?:' | sort -u > l.txt
while read -r u; do c=$(curl -sL -m 30 -A "$UA" -o b -w '%{http_code} %{url_effective}' "$u" 2>/dev/null); echo "$c <- $u | $(tr -d '\n\r' < b 2>/dev/null | grep -oiE '<title[^>]*>[^<]{0,80}' | head -1)"; done < l.txt
echo ==; for d in kvazars.com www.chadvernon.com www.wieringsoftware.nl; do curl -s "https://dns.google/resolve?name=$d&type=A" | head -c 300; echo; done
true
