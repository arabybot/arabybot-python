#!/bin/bash
# Makes dist/arabybotwhatsapp.zip, the file a shop owner uploads in the Module Manager.
set -eu
cd "$(dirname "$0")"; rm -rf dist; mkdir dist
find arabybotwhatsapp -type f | LC_ALL=C sort | zip -X -q dist/arabybotwhatsapp.zip -@
ls -l dist/arabybotwhatsapp.zip
