# start-peer.sh <router>: runs inside the container of one computer
ip route replace default via "$1"
busybox httpd -p 8080 -h /w 2>/dev/null || true
exec netbird service run --log-file console --log-level info
