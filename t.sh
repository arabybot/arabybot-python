docker run --rm debian:13 bash -c '
apt-get -qq update >/dev/null 2>&1; apt-get -qq install -y convmv rsync python3 >/dev/null 2>&1; export LC_ALL=C.UTF-8; mkdir /d; cd /d
python3 -c "
import unicodedata as U
for n in (\"أسعار.pdf\",\"résumé.pdf\",\"فاتورة.pdf\"): open(U.normalize(\"NFD\",n),\"w\").write(\"x\")"
show() { python3 -c "
import os,unicodedata as U
for n in sorted(os.listdir(\"$1\")): print(\"  \", \"one  \" if U.normalize(\"NFC\",n)==n else \"split\", n)"; }
echo start; show .; echo; echo "convmv, dry"; convmv -r -f utf8 -t utf8 --nfc . 2>&1; echo; echo "convmv --notest"; convmv -r -f utf8 -t utf8 --nfc --notest . 2>&1; show .
echo; echo "a second copy with whole names beside an old split one, then --delete"; mkdir /src /dst; python3 -c "
import unicodedata as U
open(\"/src/أسعار.pdf\",\"w\").write(\"x\"); open(\"/dst/\"+U.normalize(\"NFD\",\"أسعار.pdf\"),\"w\").write(\"x\"); open(\"/dst/upload-by-visitor.jpg\",\"w\").write(\"x\")"
rsync -a /src/ /dst/; show /dst; rsync -av --delete -n /src/ /dst/; rsync --version | grep -o iconv'
