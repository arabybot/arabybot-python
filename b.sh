U='https://rdap.gmoregistry.net/rdap/domain/google.shop'
for i in 1 2 3; do
for a in 'fetch libfetch/2.0' 'freebsd-domain-expiry/1.0.0 (+https://arabyhost.com)' 'freebsd-domain-expiry/1.0.0' 'Mozilla/5.0 (compatible; freebsd-domain-expiry/1.0.0; +https://arabyhost.com)'; do
  echo "== $a"; fetch -T 15 -o /tmp/x --user-agent="$a" "$U" 2>&1 | tail -n 1 | cut -c1-150; grep -c expiration /tmp/x; rm -f /tmp/x
done; done
fetch -v -T 15 -o - --user-agent='freebsd-domain-expiry/1.0.0 (+https://arabyhost.com)' "$U" 2>&1 | cut -c1-200 | tail -n 6
