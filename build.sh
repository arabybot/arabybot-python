#!/bin/bash
# Makes the package that Joomla installs: plg_system_arabybotchat-<version>.zip
cd "$(dirname "$0")" || exit 1
version=$(sed -n 's:.*<version>\(.*\)</version>.*:\1:p' arabybotchat.xml)
rm -f plg_system_arabybotchat-*.zip
zip -q -r -X "plg_system_arabybotchat-$version.zip" arabybotchat.xml LICENSE services src media language
echo "plg_system_arabybotchat-$version.zip"
