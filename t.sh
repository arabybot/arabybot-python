docker run --rm -v $PWD:/w:ro debian:13 sh /w/in.sh 2>&1 | grep -v -iE 'pull|digest|status'
echo "== the page as the wiki builds it"; git clone -q --depth 1 https://github.com/squid-cache/squid-cache.github.io site; cp Ncsa.md site/docs/ConfigExamples/Authenticate/Ncsa.md; cd site; cat bin/serve
docker run --rm -v $PWD:/s -w /s ruby:3.3 bash -c "bundle install --quiet 2>&1 | tail -3; cd docs 2>/dev/null; bundle exec jekyll build -d /s/out 2>&1 | tail -5"
cp out/ConfigExamples/Authenticate/Ncsa.html ../../out/ 2>/dev/null || find out -name 'Ncsa*' | head; cp -r out/assets ../../out/assets 2>/dev/null; true
