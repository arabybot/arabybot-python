# A throwaway container: our own certificate authority, and app.arabybot.com on this machine
cd /tmp
openssl req -x509 -newkey rsa:2048 -nodes -keyout ca.key -out ca.crt -days 2 -subj '/CN=Test CA' 2>/dev/null
openssl req -newkey rsa:2048 -nodes -keyout srv.key -out srv.csr -subj '/CN=app.arabybot.com' 2>/dev/null
printf 'subjectAltName=DNS:app.arabybot.com\n' > san; openssl x509 -req -in srv.csr -CA ca.crt -CAkey ca.key -CAcreateserial -out srv.pem -days 2 -extfile san 2>/dev/null
if [ -d /etc/pki/ca-trust/source/anchors ]; then cp ca.crt /etc/pki/ca-trust/source/anchors/; update-ca-trust
else cp ca.crt /usr/local/share/ca-certificates/test-ca.crt; update-ca-certificates >/dev/null 2>&1; fi
echo '127.0.0.1 app.arabybot.com' >> /etc/hosts
touch api.log; (python3 /src/tests/api.py > api.err 2>&1 &); sleep 1
install -m 755 /src/arabybot-missed-call /usr/local/bin/arabybot-missed-call
sed -e 's/^KEY=.*/KEY=abk_test_0123456789/' -e 's/^BUSINESS=.*/BUSINESS="Al Nour \\"Clinic\\""/' /src/arabybot-missed-call.conf > /etc/arabybot-missed-call.conf
