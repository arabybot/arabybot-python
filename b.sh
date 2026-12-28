openssl version
fetch -q -o /tmp/dns.json https://data.iana.org/rdap/dns.json
for t in shop info tech; do
  s=$(tr -d ' \n' < /tmp/dns.json | sed 's/\]\]/\
/g' | grep "\"$t\"" | grep -o 'https:[^"]*' | head -1); h=$(echo "$s" | sed 's,https://,,; s,/.*,,'); p=$(echo "$s" | sed 's,https://[^/]*,,')
  echo "=== $t $s"
  fetch -v -T 15 -o /dev/null "${s%/}/domain/google.$t" 2>&1 | tail -n 3
  for g in default X25519:P-256:P-384; do
    o=; [ $g = default ] || o="-groups $g"
    echo "-- openssl $g"; printf 'GET %sdomain/google.%s HTTP/1.1\r\nHost: %s\r\nAccept: */*\r\nConnection: close\r\n\r\n' "$p" "$t" "$h" | timeout 15 openssl s_client -quiet $o -connect "$h:443" -servername "$h" -verify 9 -verify_return_error -verify_hostname "$h" 2>&1 | grep -v "^verify\|^depth" | cut -c1-160 | head -n 6
  done
done
