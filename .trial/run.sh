bash test/run.sh; echo "exit $?"
python3 .trial/readme.py "$(cat .trial/module)" "$CADDY"; echo "readme $?"
"$CADDY" fmt --diff test/Caddyfile
grep "rror" /tmp/caddy.log | head -3
docker exec wp php -v | head -1; docker exec wp cat wp-includes/version.php | grep "wp_version ="
