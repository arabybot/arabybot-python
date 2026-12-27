#!/bin/bash
# Adds names in the example app while `npx convex dev` runs, and shows what their registries answered.
set -e
for name in https://www.wikipedia.org/wiki/Egypt convex.dev bbc.co.uk example.eg this-name-is-surely-free-20261227.com; do
  npx convex run domains:add "{\"team\":\"nile\",\"name\":\"$name\"}" > /dev/null
done
for second in $(seq 40); do
  list=$(npx convex run domains:list '{"team":"nile"}')
  grep -q '"status": "checking"' <<< "$list" || break
  sleep 1
done
echo "$list"
npx convex run domains:warnings '{"team":"nile"}'
