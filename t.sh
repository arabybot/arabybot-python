mkdir -p ../out
O=$PWD/../out
exec > >(tee $O/sum.txt) 2>&1
which uv || pip install -q uv
export PATH=$HOME/.local/bin:$PATH
one() { # python, snakemake
  local N=py$1-$2 V=/tmp/v-$1-$2
  uv venv -q --seed -p $1 $V
  local S=snakemake; [ $2 != new ] && S="snakemake==$2"
  uv pip install -q -p $V/bin/python "$S" pytest ./pkg > $O/inst-$N.txt 2>&1
  uv pip list -p $V/bin/python 2>/dev/null | grep -i snakemake > $O/ver-$N.txt
  ( mkdir -p /tmp/w-$N && cp -r pkg/tests pkg/pyproject.toml /tmp/w-$N/ && cd /tmp/w-$N && timeout 600 $V/bin/python -m pytest -q tests > $O/test-$N.txt 2>&1 )
  echo "== $N: $(tr '\n' ' ' < $O/ver-$N.txt)"; tail -2 $O/test-$N.txt | cut -c1-300
}
one 3.11 9.12.0 &
one 3.13 new &
one 3.14 new &
wait
cd pkg
uvx ruff check . ; uvx ruff format --check .
uvx --from build pyproject-build -q && uvx twine check dist/*
/tmp/v-3.13-new/bin/python -m snakemake --help | grep -A60 website | head -60 > $O/help.txt
for f in $O/test-*.txt; do echo "#### $f"; grep -E "^(E  |FAILED|ERROR)" $f | cut -c1-400 | head -40; done
cp dist/* $O/
# a real Apache in front of a real report
V=/tmp/v-3.13-new; mkdir -p /tmp/wf && cd /tmp/wf
$V/bin/python - <<'P'
import sys; sys.path.insert(0,'/tmp/w-py3.13-new/tests')
from test_plugin import SNAKEFILE
open('Snakefile','w').write(SNAKEFILE); open('about.rst','w').write('RNA-seq of twelve samples.\n'); open('counts.rst','w').write('Reads per gene.\n')
P
$V/bin/python -m snakemake --cores 1 > /dev/null 2>&1
SNAKEMAKE_REPORT_WEBSITE_PASSWORD='a long password' $V/bin/python -m snakemake --reporter website --report-website-path out/rna --report-website-title 'RNA-seq, December' --report-website-user lab --report-website-htpasswd-path /srv/lab.htpasswd 2>&1 | tail -4
sudo apt-get install -y -qq apache2 > /dev/null 2>&1; sudo a2enmod -q headers auth_basic authn_file > /dev/null; sudo sed -i '/<Directory \/var\/www\/>/,/<\/Directory>/s/AllowOverride None/AllowOverride All/' /etc/apache2/apache2.conf; sudo service apache2 restart
sudo cp -r out/rna /var/www/html/rna; sudo cp out/rna.htpasswd /srv/lab.htpasswd; sudo chmod 644 /srv/lab.htpasswd
c() { curl -s -o /dev/null -w "%{http_code} $*\n" "$@"; }
c http://localhost/rna/ ; c -u lab:wrong http://localhost/rna/ ; c -u 'lab:a long password' http://localhost/rna/
F=$(cd out/rna; find data -name counts.tsv); c http://localhost/rna/$F; c -u 'lab:a long password' http://localhost/rna/$F; curl -sI -u 'lab:a long password' http://localhost/rna/$F | grep -i robots; c -u 'lab:a long password' http://localhost/rna/data/; c -u 'lab:a long password' http://localhost/rna/.htaccess
$V/bin/python -m pip install -q playwright; $V/bin/playwright install --with-deps chromium > /dev/null 2>&1
$V/bin/python - $O <<'P'
import sys
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(); c=b.new_context(viewport={'width':1300,'height':800},http_credentials={'username':'lab','password':'a long password'}); g=c.new_page(); bad=[]
    g.on('pageerror',lambda e: bad.append(str(e)[:200])); g.on('response',lambda r: r.status>=400 and bad.append(f'{r.status} {r.url}'))
    g.goto('http://localhost/rna/'); g.wait_for_timeout(2500); print('title',g.title()); g.screenshot(path=sys.argv[1]+'/report.png')
    g.get_by_text('Counts',exact=True).first.click(); g.wait_for_timeout(800); g.screenshot(path=sys.argv[1]+'/counts.png'); print('problems',bad)
P
true
