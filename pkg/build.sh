#!/bin/bash
# Makes the file a store owner uploads, one for each OpenCart generation. The name matters to OpenCart 4: it becomes the folder.
set -eu
cd "$(dirname "$0")"; rm -rf dist
for v in 4 3; do
  mkdir -p dist/opencart-$v
  (cd opencart-$v && find . -type f | sed 's#^\./##' | LC_ALL=C sort | zip -X -q ../dist/opencart-$v/turnstile_hcaptcha.ocmod.zip -@)
done
ls -l dist/*/*.zip
