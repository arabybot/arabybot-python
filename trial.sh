mkdir -p ../out; O=$(cd ../out; pwd)
say() { echo "$1 exit $2" >> $O/sum.txt; }
npm install --no-audit --no-fund > $O/install.txt 2>&1; say install $?
npx tsc --noEmit > $O/tsc.txt 2>&1; say types $?
npm run build > $O/build.txt 2>&1; say build $?
npm test > $O/test.txt 2>&1; say tests $?
npm pack --ignore-scripts > $O/pack.txt 2>&1; say pack $?; tar tzf *.tgz >> $O/pack.txt; cp package-lock.json $O/
for v in ${VERSIONS:-2.8.8 2.12.6 2.18.0 2.25.5}; do bash test/shop/shop.sh *.tgz $v $O/$v >> $O/sum.txt 2>&1; say "shop $v" $?; done
