#!/bin/bash
# Applies the examples with the real Cloudflare provider against the stand-in in tests/fake, changes them and destroys
# them again. Usage: tests/apply.sh [tofu|terraform]
set -euo pipefail

cli=${1:-tofu}
here=$(cd "$(dirname "$0")/.." && pwd)
port=8787
export CLOUDFLARE_API_TOKEN=TESTTOKEN CLOUDFLARE_BASE_URL="http://127.0.0.1:$port/client/v4/" TF_IN_AUTOMATION=1
a=$(printf 'a%.0s' {1..32}) b=$(printf 'b%.0s' {1..32}) c=$(printf 'c%.0s' {1..32})

python3 "$here/tests/fake/cloudflare.py" $port &
server=$!
trap 'kill $server' EXIT
sleep 1

expect() { # expect <records> <what>
  local count
  count=$(curl -fsS "http://127.0.0.1:$port/count")
  [ "$count" = "$1" ] || { echo "$2: $count records instead of $1"; exit 1; }
  echo "ok: $2, $1 records"
}

check() { # check <folder> <records> <variables>...
  local folder=$1 records=$2
  shift 2
  cd "$here/examples/$folder"
  "$cli" init -input=false -no-color > /dev/null
  "$cli" validate -no-color
  "$cli" apply -auto-approve -input=false -no-color "$@" | tail -n 30
  expect "$records" "$folder applied"
  "$cli" plan -detailed-exitcode -input=false -no-color "$@" > /dev/null || { echo "$folder: a second plan wants changes"; exit 1; }
  echo "ok: $folder, a second plan has no changes"
  curl -fsS "http://127.0.0.1:$port/zone" > "${ZONES:-/tmp}/$folder.zone"
  if command -v named-checkzone > /dev/null; then
    named-checkzone -k ignore example.com "${ZONES:-/tmp}/$folder.zone"
  fi
}

key="v=DKIM1; k=rsa; p=$(openssl genrsa 2048 2> /dev/null | openssl rsa -pubout -outform DER 2> /dev/null | base64 -w0)"
check google-workspace 8 -var "zone_id=$a" -var "google_dkim=$key"
key="v=DKIM1; k=rsa; p=$(openssl genrsa 2048 2> /dev/null | openssl rsa -pubout -outform DER 2> /dev/null | base64 -w0)"
"$cli" plan -input=false -no-color -var "zone_id=$a" -var "google_dkim=$key" | grep -F '0 to add, 1 to change, 0 to destroy'
"$cli" destroy -auto-approve -input=false -no-color -var "zone_id=$a" -var "google_dkim=$key" > /dev/null
expect 0 "google-workspace destroyed"

check parked-domains 13 -var "main_zone_id=$a" -var "parked={\"example.net\"=\"$b\",\"example.org\"=\"$c\"}"
"$cli" destroy -auto-approve -input=false -no-color -var "main_zone_id=$a" -var "parked={\"example.net\"=\"$b\",\"example.org\"=\"$c\"}" > /dev/null
expect 0 "parked-domains destroyed"
