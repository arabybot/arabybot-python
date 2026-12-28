while read -r u; do : > p.html; curl -sL -m 30 --compressed -A "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0 Safari/537.36" -o p.html -w "%{http_code} | $u | %{url_effective} | " "$u"; grep -oiE '<title[^>]*>[^<]*' p.html | head -1 | sed 's/<[^>]*>//' | cut -c1-90; echo; done < urls.txt > ../out/links.txt 2>&1
for h in $(sed 's#.*//##;s#/.*##' urls.txt | sort -u); do echo "$h $(dig +short $h | tr '\n' ' ')"; done > ../out/dns.txt 2>&1
true
