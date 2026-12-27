O=$PWD/../out; mkdir -p $O; export LANG=en_US.UTF-8; chmod +x fakessh; F=$PWD/fakessh; mkdir -p /tmp/a /tmp/far; swiftc make.swift -o /tmp/mk; /tmp/mk /tmp/a; for n in résumé.pdf Größe.png año.jpg; do cp make.swift /tmp/x.swift; done
cat > /tmp/l.swift <<'S'
import Foundation
for n in ["résumé.pdf","Größe.png","año.jpg"] { try! "x".write(to: URL(fileURLWithPath:"/tmp/a").appendingPathComponent(n), atomically: true, encoding: .utf8) }
S
swiftc /tmp/l.swift -o /tmp/ml && /tmp/ml; echo "== on the Mac"; python3 names.py /tmp/a
brew install rsync 2>&1 | tail -1; R=$(brew --prefix)/bin/rsync; hash -r; echo "which after install: $(which rsync)"; $R --version | head -1
echo "== push, no option"; mkdir /tmp/far/one; $R -a -e $F /tmp/a/ host:one/; python3 names.py /tmp/far/one
echo "== push with --iconv=utf-8-mac,utf-8"; mkdir /tmp/far/two; $R -av --iconv=utf-8-mac,utf-8 -e $F /tmp/a/ host:two/; python3 names.py /tmp/far/two
echo "== run it again: is anything sent twice?"; $R -av --iconv=utf-8-mac,utf-8 -e $F /tmp/a/ host:two/
echo "== pull back with the same option"; mkdir /tmp/back; $R -a --iconv=utf-8-mac,utf-8 -e $F host:two/ /tmp/back/; python3 names.py /tmp/back; diff <(ls /tmp/a) <(ls /tmp/back) && echo same list
echo "== the order turned round"; mkdir /tmp/far/three; $R -a --iconv=utf-8,utf-8-mac -e $F /tmp/a/ host:three/ 2>&1 | head -3; python3 names.py /tmp/far/three | head -4
echo "== Apple's rsync pushing"; mkdir /tmp/far/four; /usr/bin/rsync -a -e $F --rsync-path=/usr/bin/rsync /tmp/a/ host:four/; python3 names.py /tmp/far/four | head -3
echo "== on the Mac a page finds the file either way"; python3 - <<P
import os,unicodedata as U
for n in ('أسعار.pdf','résumé.pdf'): print(n, 'typed:', os.path.exists('/tmp/a/'+U.normalize('NFC',n)), 'split:', os.path.exists('/tmp/a/'+U.normalize('NFD',n)))
P
echo "== zip from Finder's own command, for the server test"; ditto -c -k --sequesterRsrc --keepParent /tmp/a $O/finder.zip; echo "== sftp"; echo "put -r /tmp/a /tmp/far/sftp" > /tmp/b; sftp -D /usr/libexec/sftp-server -b /tmp/b x 2>&1 | tail -2; python3 names.py /tmp/far/sftp 2>/dev/null | head -3
echo "== curl's upload and a browser's file name"; python3 - <<P
import os; print(sorted(os.listdir('/tmp/a'))[:3])
P
