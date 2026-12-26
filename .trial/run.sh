bash test/run.sh; echo "exit $?"
echo -n 0123456789abcdef | sudo tee /run/secrets_github > /dev/null; sudo mkdir -p /run/secrets; sudo mv /run/secrets_github /run/secrets/github_webhook
export META_APP_SECRET=0123456789abcdef META_VERIFY_TOKEN=x
python3 .trial/readme.py "$(cat .trial/module)" "$CADDY"; echo "readme $?"
sed 's/verify_token.*/&\n\t\treport_only/' test/Caddyfile > /tmp/report.Caddyfile
"$CADDY" run --config /tmp/report.Caddyfile > /tmp/report.log 2>&1 & sleep 3
curl -s -d '{}' -H "X-Hub-Signature-256: sha256=00" http://127.0.0.1:8000/webhook/whatsapp; echo
grep webhook_verify /tmp/report.log
"$CADDY" fmt --diff test/Caddyfile
