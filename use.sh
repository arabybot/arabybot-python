set -x
franco-arabic "ana 3ayez a3raf el se3r"
echo "ezayak 3amel eh" | franco-arabic
franco-arabic --help
printf '$TTL 3600\n@ IN SOA ns1.example.com. admin.example.com. (1 7200 3600 1209600 3600)\n@ IN NS ns1.example.com.\n@ IN NS ns2.example.com.\nwww IN CNAME example.com.\nwww IN A 192.0.2.1\n' > bad.zone
dns-zone-check bad.zone; echo "code $?"
dns-zone-check - < bad.zone; echo "code $?"
dns-zone-check --help
