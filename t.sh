mkdir -p ../out
curl -s https://api.ipify.org | awk -F. '{print "first part of my address", ($1<128 ? "low" : "high")}'
for d in low high; do for f in index.html admin-ajax.php other.php; do curl -s -m 15 -o /dev/null -w "$d/$f %{http_code}\n" "https://try.arabyhost.site/names/nbt/$d/$f"; done; done
curl -sI https://try.arabyhost.site/names/nbt/low/index.html | head -12
true
