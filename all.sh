#!/bin/bash
echo "=== PHP $1, Contao $2"
export COMPOSER_NO_INTERACTION=1
rm -rf "unit-$2"; cp -r bundle "unit-$2"; (cd "unit-$2"; composer require --no-update -q "contao/core-bundle:$2.*"; composer update --no-progress > c.log 2>&1 || grep -A25 "could not be resolved" c.log; composer show terminal42/notification_center 2>/dev/null | sed -n 's/^versions/notification center/p'; composer validate --strict 2>&1 | tail -3; vendor/bin/phpunit 2>&1 | tail -40)
bash real.sh "$2" "${2/./}" 2>&1 | cut -c1-1200
