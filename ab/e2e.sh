# On a real backend: an order is added and shipped, and its message is followed. The trial gives a key that ArabyBot does not know.
call() { npx convex run "$@" 2>&1; }
if [ "$1" != again ]; then
  id=$(call orders:add '{"customer":"Sara","phone":"+20 100 000 0000"}' | grep -oE '"[a-z0-9]{20,}"' | tr -d '"' | tail -1); echo "order $id"; echo $id > /tmp/order
  call orders:ship "{\"id\":\"$id\"}"; sleep 6
fi
id=$(cat /tmp/order); call orders:message "{\"id\":\"$id\"}"; call orders:get "{\"id\":\"$id\"}"
