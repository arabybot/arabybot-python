#!/bin/bash
# Makes the file a store owner uploads, one for each OpenCart generation. The two share src/; only the controllers and the
# frame of the settings page differ. OpenCart 4 takes the folder's name from the file, so that one has no version in it.
set -eu
cd "$(dirname "$0")"; rm -rf dist; mkdir dist
for v in 4 3; do
  t=dist/$v; cp -r opencart-$v $t
  if [ $v = 4 ]; then f=arabybot_whatsapp.ocmod.zip; lib=$t/system/library; page=$t/admin/view/template/module; else f=arabybot_whatsapp-opencart3.ocmod.zip; lib=$t/upload/system/library; page=$t/upload/admin/view/template/extension/module; fi
  mkdir -p $lib/arabybot_whatsapp $page
  cat src/head.php src/api.php <(echo) src/phone.php <(echo) src/shop.php > $lib/arabybot_whatsapp/arabybot_whatsapp.php
  for l in ar en fr; do cp src/text/$l.php $lib/arabybot_whatsapp/text_$l.php; done
  cat src/shell/$v-head.twig src/page.twig src/shell/foot.twig > $page/arabybot_whatsapp.twig
  (cd $t && find . -type f | sed 's#^\./##' | LC_ALL=C sort | zip -X -q ../$f -@)
done
ls -l dist/*.zip
