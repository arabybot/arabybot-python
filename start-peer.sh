# start-peer.sh <router>: runs inside the container of one computer
ip route replace default via "$1"
true
exec netbird service run --log-file console --log-level info
