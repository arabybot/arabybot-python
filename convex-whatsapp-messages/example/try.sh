#!/bin/bash
# Ships an order in the example app while `npx convex dev` runs, and follows its message.
# With a key that ArabyBot does not know, nothing is sent and the message says why.
set -e
id=$(npx convex run orders:add '{"customer":"Sara","phone":"+20 100 000 0000"}' | tr -d '"' | tail -1)
npx convex run orders:ship "{\"id\":\"$id\"}" > /dev/null
for second in $(seq 20); do
  message=$(npx convex run orders:message "{\"id\":\"$id\"}")
  grep -q '"status": "queued"' <<< "$message" || break
  sleep 1
done
echo "$message"
npx convex run orders:get "{\"id\":\"$id\"}"
