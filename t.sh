A='Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36'
while read -r u; do
  c=$(curl -sL -m 25 -A "$A" -o p.html -w '%{http_code} %{url_effective} %{errormsg}' "$u")
  t=$(tr '\n' ' ' < p.html | grep -oiE '<title[^>]*>[^<]*' | head -1 | sed 's/<[^>]*>//' | cut -c1-80)
  echo "$c | $u | $t"; : > p.html
done <<'L'
https://translatorgenie.com/translate/kermit.html
https://photo-to-text.com/el-nou-projecte-kermit/
https://docs.google.com/document/d/1RgV11y88GmYr2yFROJO_-W43NIQlhvEgA_xTTpvbIWs/edit
https://mattressmozz.com/portfolio/kermit-project
https://scandicsciences.com/nn-no/det-nye-kermit-prosjektet-med-apen-kildekode/
https://pocket-guidebook.com/kermitproject-portuguese.html
https://realms.estate/the-kermit-project/
https://www.bell-labs.com/usr/dmr/www/picture.html
https://news.linboard.org/birth-of-an-internet-lo-and-behold/
https://www.pcworld.idg.com.au/slideshow/366677/brief-history-computer-displays/
https://gameboost.com/blog/programming-eniac-arabic
https://www.bluehorizonprints.com.au/the-kermit-project-new-york-city-usa-arabic/
https://studycrumb.com/translations/teletajpy
https://writemyessay4me.org/translations/teletype-koneet
https://prothesiswriter.com/translations/teletypes
https://writemypaper4me.org/translations/fernschreibmaschinen
https://admission-writer.com/translations/macchine-telescriventi
https://justdomyhomework.com/translations/maszyny-dalekopisowe
https://studybounty.com/translations/teletajpy
https://pro-academic-writers.com/translations/maquinas-de-teletipo
https://skyclinic.ua/translation/teletajpi/
L
true
