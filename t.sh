openssl genrsa -out k.pem 2048 2>/dev/null; openssl rsa -in k.pem -pubout -outform DER 2>/dev/null | base64 -w0 > key.txt
python3 gen.py; docker run -d --name bind -v "$PWD:/w" --entrypoint sleep internetsystemsconsortium/bind9:9.20 3600 | tail -1; docker run -d --name knot -v "$PWD:/w" --entrypoint sleep cznic/knot:latest 3600 | tail -1
for x in "-m fail:mx-ip" "-M fail:mx-cname" "-k fail:host-under" "-k fail:idn" "-S fail:srv-ip" "-m fail -M fail -k fail:mx-dot" "-m fail -M fail -k fail:mx-none" "-m fail -M fail -k fail:txt-semi" "-m fail -M fail -k fail:ok"; do o=${x%%:*}; f=${x#*:}; echo "## $o $f"; docker exec bind named-checkzone $o example.com /w/z/$f.zone; echo "exit $?"; done
echo "## knot 255"; docker exec knot kzonecheck -p -o example.com /w/z/txt-255.zone | grep long | cut -c1-420
echo "## bind semi"; docker exec bind named-checkzone -D example.com /w/z/txt-semi.zone | grep _dmarc; docker exec bind named-checkzone -D example.com /w/z/txt-space.zone | grep spf1; docker exec bind named-checkzone -D example.com /w/z/mx-dot.zone | grep MX
tar czf ../out/zones.tgz z
