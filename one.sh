#!/bin/bash
h=$1; UA="Mozilla/5.0 (X11; Linux x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0 Safari/537.36"; f=$(mktemp)
for u in https://www.$h/ https://$h/ http://www.$h/ http://$h/; do
 r=$(curl -sL -m 25 --max-redirs 8 -A "$UA" -H "Accept-Language: es-UY,es" -o $f -w "%{http_code} %{url_effective} e%{exitcode}" "$u"); echo "$u $r $(stat -c %s $f) $(grep -aoiE '<title[^>]*>[^<]*' $f | head -1 | sed 's/<[^>]*>//' | tr -d '\r\n' | cut -c1-80)"; : > $f
done; /bin/true
