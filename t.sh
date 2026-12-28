mkdir -p ../out site; cp -r tests/. site/; chmod -R a+rX site
curl -s https://api.ipify.org | awk -F. '{print "my address is", ($1<128 ? "low" : "high")}'
L=$(ls tests); U=https://try.arabyhost.site/names/nbt
for d in $L; do for f in index.html admin-ajax.php; do curl -s -m 15 -o /dev/null -w "litespeed $d/$f %{http_code}\n" "$U/$d/$f"; done; done
printf '<Directory "/usr/local/apache2/htdocs">\nAllowOverride All\n</Directory>\n' > x.conf
docker pull -q httpd:2.4; docker pull -q curlimages/curl:latest
docker run -d --name webserver -v $PWD/site:/usr/local/apache2/htdocs:ro -v $PWD/x.conf:/x.conf:ro httpd:2.4 sh -c "sed -i 's/^#LoadModule rewrite/LoadModule rewrite/;s/^#LoadModule access_compat/LoadModule access_compat/' conf/httpd.conf; echo 'Include /x.conf' >> conf/httpd.conf; exec httpd-foreground" 2>&1 | tail -3; sleep 3
W=$(docker inspect -f '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}' webserver); echo "web server at $W"
printf 'ip -4 addr show eth0 | grep -o "inet [0-9.]*"\nfor d in $L; do for f in index.html admin-ajax.php; do curl -s -o /dev/null -w "apache $d/$f %%{http_code}\\n" http://$W/$d/$f; done; done\n' > c.sh; chmod a+r c.sh
docker run --rm -e W=$W -e "L=$(echo $L)" -v $PWD/c.sh:/c.sh:ro curlimages/curl:latest sh /c.sh
docker exec webserver httpd -v | head -1; docker logs webserver 2>&1 | grep -v GET | tail -4 | cut -c1-200
true
