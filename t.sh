openssl genrsa -out k.pem 2048 2>/dev/null; openssl rsa -in k.pem -pubout -outform DER 2>/dev/null | base64 -w0 > key.txt
python3 gen.py; docker run -d --name bind -v "$PWD:/w" --entrypoint sleep internetsystemsconsortium/bind9:9.20 3600 > /dev/null 2>&1
for f in mx-none mx-dot mx-cname mx-ip; do for o in "-m fail" "-M fail"; do docker exec bind named-checkzone $o example.com /w/z/$f.zone > o 2>&1; echo "$f $o exit $?"; done; done
