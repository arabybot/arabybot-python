# router.sh <inner network>: a home router. Inside may go out, nothing from outside may come in unasked.
apk add -q iptables
OUT=$(ip -o -4 addr show | awk '$4 ~ /^198\.51\.100\./ {print $2}')
iptables -t nat -A POSTROUTING -o "$OUT" -s "$1" -j MASQUERADE
iptables -A FORWARD -i "$OUT" -m conntrack --ctstate ESTABLISHED,RELATED -j ACCEPT
iptables -A FORWARD -i "$OUT" -j DROP
echo "router ready, outside is $OUT"
exec sleep 9999
