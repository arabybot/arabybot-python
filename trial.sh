mkdir -p report; exec > >(tee report/sum.txt) 2>&1
root=$PWD; t() { local n=$1; shift; "$@" > "$root/report/$n.txt" 2>&1; echo "$n: exit $?"; }
cd "$root/ocr"; t ocr-ci npm ci; t browser npx playwright install --with-deps chromium-headless-shell; t ocr-files npm run files; t ocr-test npm test; t ocr-bundle bash test/bundle.sh
tail -n 2 "$root/report/ocr-test.txt"
pack=$(npm pack --silent); cp "$pack" "$root/report/"
cd "$root/pdf"; npm pkg set "dependencies.arabic-ocr=file:$root/ocr/$pack"; t pdf-install npm install; t pdf-files npm run files; t pdf-test npm test; cat "$root/report/pdf-test.txt"
sudo apt-get install -y --no-install-recommends poppler-utils > /dev/null 2>&1; pdftotext test/out/pages.pdf "$root/report/pages.txt"; wc -w "$root/report/pages.txt"; head -8 "$root/report/pages.txt"
cp test/out/pages.pdf "$root/report/"; rm -f "$root/report/"*.tgz; sleep 1
