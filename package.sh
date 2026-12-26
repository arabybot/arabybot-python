#!/bin/sh
# Makes dist/redmine_whatsapp_notifications-<version>.zip with the folder Redmine expects.
set -e
cd "$(dirname "$0")"
name=redmine_whatsapp_notifications
version=$(sed -n "s/^  version '\([0-9.]*\)'/\1/p" init.rb)
rm -rf dist
mkdir -p "dist/$name"
cp -R init.rb app config lib LICENSE README.md CHANGELOG.md "dist/$name/"
cd dist
zip -qr "$name-$version.zip" "$name"
rm -r "$name"
echo "dist/$name-$version.zip"
