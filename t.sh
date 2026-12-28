mkdir -p ../out site; cp -r tests/. site/; chmod -R a+rX site
printf '<Directory "/usr/local/apache2/htdocs">\nAllowOverride All\n</Directory>\n' > x.conf
docker pull -q httpd:2.4; docker pull -q curlimages/curl:latest
docker run -d --name w -v $PWD/site:/usr/local/apache2/htdocs:ro -v $PWD/x.conf:/x.conf:ro httpd:2.4 sh -c "echo 'Include /x.conf' >> conf/httpd.conf; exec httpd-foreground" 2>&1 | tail -3; sleep 3
docker ps -a --format '{{.Names}} {{.Status}}'
W=$(docker inspect -f '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}' w); echo "web server at $W"
printf 'ip -4 addr show eth0 | grep -o "inet [0-9.]*"\nfor d in low high low2 high2 low3 high3 a1 a3 a5 a6 c1 c2; do for f in index.html admin-ajax.php; do curl -s -o /dev/null -w "apache $d/$f %%{http_code}\\n" http://$W/$d/$f; done; done\n' > c.sh; chmod a+r c.sh
docker run --rm -e W=$W -v $PWD/c.sh:/c.sh:ro curlimages/curl:latest sh /c.sh
docker exec w httpd -v | head -1; docker logs w 2>&1 | tail -4 | cut -c1-200
true
