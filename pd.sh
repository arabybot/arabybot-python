# checks one zone with a fresh bind-backend configuration
mkdir -p /tmp/p; printf 'zone "example.com" { type master; file "/w/z/%s.zone"; };\n' "$1" > /tmp/p/named.conf
printf 'launch=bind\nbind-config=/tmp/p/named.conf\n' > /tmp/p/pdns.conf
pdnsutil --config-dir=/tmp/p zone check example.com 2>&1 || pdnsutil --config-dir=/tmp/p check-zone example.com 2>&1
