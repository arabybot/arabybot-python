UA="Mozilla/5.0 (X11; Linux x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0 Safari/537.36"
curl -s https://ipinfo.io/country
for h in aalter knesselare deinze nevele kruishoutem zingem lovendegem waarschoot zomergem meeuwen-gruitrode opglabbeek neerpelt overpelt puurs sint-amands antwerpen borsbeek beveren kruibeke zwijndrecht bilzen hoeselt hasselt kortessem lochristi wachtebeke lokeren moerbeke merelbeke melle nazareth depinte galmaarden gooik herne tessenderlo ham tielt meulebeke tongeren borgloon wingene ruiselede pelt gemeentepelt bilzen-hoeselt nazareth-depinte beveren-kruibeke-zwijndrecht gemeentebkz; do
 for u in https://www.$h.be/ https://$h.be/ http://www.$h.be/ http://$h.be/; do
  r=$(curl -sL -m 20 --retry 1 -A "$UA" -o /tmp/b -w "%{http_code} %{url_effective} e%{exitcode} v%{ssl_verify_result}" "$u"); echo "$u $r $(grep -oiE '<title[^>]*>[^<]*' /tmp/b 2>/dev/null | head -1 | sed 's/<[^>]*>//' | cut -c1-60)"; : > /tmp/b
 done; done
