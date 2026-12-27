#!/bin/bash
# Makes the file a store owner uploads, one for each OpenCart generation. OpenCart 4 takes the folder's name from the file,
# so that one has no version in its name.
set -eu
cd "$(dirname "$0")"; rm -rf dist
mkdir dist
for v in 4 3; do
  f=turnstile_hcaptcha.ocmod.zip; [ $v = 4 ] || f=turnstile_hcaptcha-opencart3.ocmod.zip
  (cd opencart-$v && find . -type f | sed 's#^\./##' | LC_ALL=C sort | zip -X -q ../dist/$f -@)
done
ls -l dist
