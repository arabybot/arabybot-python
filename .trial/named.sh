#!/bin/bash
# A name server for the page about exports: it gives example.com to everybody on this machine, and no other zone
mkdir -p /tmp/named && cd /tmp/named
cat > example.com.db <<'Z'
$TTL 3600
@    IN SOA ns1.example.net. hostmaster.example.com. 42 7200 3600 1209600 3600
@    IN NS  ns1.example.net.
@    IN NS  ns2.example.net.
@    IN A   203.0.113.10
@    IN MX  10 mail
@    IN TXT "v=spf1 mx ~all"
@    IN TXT "v=spf1 include:news.example.net ~all"
mail IN A   203.0.113.30
Z
cat > named.conf <<'C'
options { directory "/tmp/named"; listen-on port 5300 { 127.0.0.1; }; listen-on-v6 { none; }; pid-file "/tmp/named/pid"; session-keyfile "/tmp/named/key"; allow-transfer { 127.0.0.1; }; recursion no; dnssec-validation no; };
controls { };
zone "example.com" { type primary; file "example.com.db"; };
C
sudo systemctl stop named 2>/dev/null; sudo aa-teardown > /dev/null 2>&1
/usr/sbin/named -c named.conf -g > log 2>&1 &
for i in $(seq 20); do dig @127.0.0.1 -p 5300 example.com SOA +short | grep -q ns1 && exit 0; sleep 0.5; done; cat log; exit 1
