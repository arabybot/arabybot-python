#!/bin/bash
# Makes dist/barqiya.zip, the file to upload
set -e
cd "$(dirname "$0")"
python3 build/make.py; python3 build/patterns.py; python3 build/languages.py
rm -f dist/barqiya.zip; mkdir -p dist/barqiya
cp -r assets languages parts patterns styles templates functions.php readme.txt screenshot.png style.css theme.json dist/barqiya/
(cd dist && zip -q -X -r barqiya.zip barqiya)
unzip -l dist/barqiya.zip | tail -1
