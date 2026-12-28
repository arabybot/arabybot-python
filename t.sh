mkdir -p ../out
curl -s https://api.ipify.org | awk -F. '{print "my address is", ($1<128 ? "low" : "high")}'
U=https://try.arabyhost.site/names/nbt
for d in low high low2 high2 low3 high3 a1 a3 a5 a6 c1 c2; do for f in index.html admin-ajax.php; do curl -s -m 15 -o /dev/null -w "litespeed $d/$f %{http_code}\n" "$U/$d/$f"; done; done
mkdir -p site; cp -r tests/. site/
printf '<Directory "/usr/local/apache2/htdocs">\nAllowOverride All\n</Directory>\n' > x.conf
docker run -d --name w -v $PWD/site:/usr/local/apache2/htdocs:ro -v $PWD/x.conf:/usr/local/apache2/conf/extra/x.conf:ro httpd:2.4 sh -c "echo 'Include conf/extra/x.conf' >> conf/httpd.conf; exec httpd-foreground" >/dev/null 2>&1; sleep 3
W=$(docker inspect -f '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}' w)
docker run --rm curlimages/curl:latest sh -c "ip -4 addr show eth0 | grep -o 'inet [0-9.]*'; for d in low high low2 high2 low3 high3 a1 a6 c1 c2; do for f in index.html admin-ajax.php; do curl -s -o /dev/null -w \"apache \$d/\$f %{http_code}\n\" http://$W/\$d/\$f; done; done" 2>&1 | grep -v -i pull
docker exec w httpd -v | head -1
true
