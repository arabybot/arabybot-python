#!/bin/bash
# The demo is written in Thmanyah Sans, the typeface of arabyhost.com. Its
# licence does not let us pass the files on, so they are not in this repository:
# this fetches the ones the site itself serves, for the pictures in the tests.
# Without them the page uses the fonts of the system.
set -u
cd "$(dirname "$0")/.." && mkdir -p site/fonts
CSS=$(curl -s -A Mozilla/5.0 https://arabyhost.com/en/ | grep -oE '/_astro/[A-Za-z0-9_.-]+\.css' | sort -u)
ALL=$(curl -s -A Mozilla/5.0 https://arabyhost.com/en/ | grep -oE '/_astro/thmanyah-sans-[a-z]+\.[A-Za-z0-9_-]+\.woff2'; for c in $CSS; do curl -s -A Mozilla/5.0 "https://arabyhost.com$c" | grep -oE '/_astro/thmanyah-sans-[a-z]+\.[A-Za-z0-9_-]+\.woff2'; done)
for weight in regular medium bold black; do
  FILE=$(echo "$ALL" | grep -m1 "sans-$weight\.")
  [ -n "$FILE" ] && curl -s -A Mozilla/5.0 -o "site/fonts/thmanyah-sans-$weight.woff2" "https://arabyhost.com$FILE"
done
ls -la site/fonts
