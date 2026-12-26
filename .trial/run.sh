set -x
composer validate --strict
composer update --no-interaction --no-progress --prefer-stable $VERSIONS 2>&1 | tail -60
vendor/bin/phpunit --display-all-issues; echo "PHPUNIT $?"
[ -n "$VERSIONS" ] || { vendor/bin/phpstan analyse --no-progress --error-format=raw; echo "PHPSTAN $?"; }
composer show yiisoft/yii2 | grep versions
