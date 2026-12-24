#!/bin/bash
# Makes dist/barqiya.zip: the theme alone, without the demo and the tests
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p dist; rm -f dist/barqiya.zip
zip -q -r -X dist/barqiya.zip package.json README.md LICENSE CHANGELOG.md ./*.hbs partials assets locales
echo "dist/barqiya.zip: $(du -k dist/barqiya.zip | cut -f1) KB"
