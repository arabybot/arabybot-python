set -x
composer --version
composer validate --strict
composer update --no-interaction --no-progress --prefer-stable $VERSIONS 2>&1 | grep -i 'yiisoft/yii2 \|problem\|error\|phpunit/phpunit '
[ -n "$VERSIONS" ] && vendor/bin/phpunit || vendor/bin/phpunit --display-all-issues; echo "PHPUNIT $?"
[ -n "$VERSIONS" ] || { vendor/bin/phpstan analyse --no-progress --error-format=raw; echo "PHPSTAN $?"; }
composer show yiisoft/yii2 | grep versions
php .trial/readme.php README.md
