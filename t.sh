O=$PWD/../out; mkdir -p $O; export LANG=en_US.UTF-8; sw_vers; diskutil info / | grep -iE 'file system personality'
mkdir -p /tmp/a/{app,shell,finder}; echo "== saved by an app (Foundation)"; swiftc make.swift -o /tmp/mk 2>&1 | tail -3; /tmp/mk /tmp/a/app; python3 names.py /tmp/a/app
echo "== typed in the shell"; for n in أسعار.pdf إعلان.jpg آراء.txt مؤسسة.png رئيسي.html فاتورة.pdf مرحبا.txt; do echo x > "/tmp/a/shell/$n"; done; python3 names.py /tmp/a/shell
echo "== renamed or created by Finder"; for n in أسعار مؤسسة فاتورة; do osascript -e "tell application \"Finder\" to make new folder at (POSIX file \"/tmp/a/finder\" as alias) with properties {name:\"$n\"}" 2>&1 | tail -1 | cut -c1-120; done; ls /tmp/a/finder | python3 -c "
import sys,unicodedata as U
for l in sys.stdin: l=l.rstrip(); print('  ','NFC' if U.normalize('NFC',l)==l else 'split',l)"
echo "== a textedit-like save through NSDocument is the same call as Foundation"
echo "== zip made by Finder's Compress (ditto -c -k --sequesterRsrc --keepParent)"; ( cd /tmp/a && ditto -c -k --sequesterRsrc --keepParent app $O/finder.zip && zip -q -r $O/zip.zip app ); python3 - <<P
import zipfile,unicodedata as U
for z in ('finder','zip'):
    for i in zipfile.ZipFile('$O/'+z+'.zip').infolist():
        n=i.filename.split('/')[-1]
        if n and not n.startswith('._'): print('  ',z,'utf8 flag' if i.flag_bits&0x800 else 'NO utf8 flag','NFC' if U.normalize('NFC',n)==n else 'split',n)
P
echo "== rsync that macOS ships"; which rsync; rsync --version | head -4; mkdir -p /tmp/b/{sys,sysconv,brew,brewconv}
rsync -a /tmp/a/app/ /tmp/b/sys/; echo plain; python3 names.py /tmp/b/sys; echo "with --iconv"; rsync -a --iconv=utf-8-mac,utf-8 /tmp/a/app/ /tmp/b/sysconv/ 2>&1 | head -4; python3 names.py /tmp/b/sysconv
echo "== Homebrew rsync"; brew install rsync 2>&1 | tail -2; R=$(brew --prefix)/bin/rsync; $R --version | head -1; $R --version | grep -i iconv; $R -a --iconv=utf-8-mac,utf-8 /tmp/a/app/ /tmp/b/brewconv/ 2>&1 | head; python3 names.py /tmp/b/brewconv
echo "== the other way, server to Mac"; mkdir -p /tmp/b/back; $R -a --iconv=utf-8-mac,utf-8 /tmp/a/shell/ /tmp/b/back/; python3 names.py /tmp/b/back | head -3
echo "== git"; mkdir -p /tmp/g && cd /tmp/g && git init -q . && git config core.precomposeunicode; cp /tmp/a/app/* . && git add -A && git -c core.quotepath=false ls-files | python3 -c "
import sys,unicodedata as U
for l in sys.stdin: l=l.rstrip(); print('  ','NFC' if U.normalize('NFC',l)==l else 'split',l)"
echo "== scp and sftp keep the bytes"; tar -C /tmp/a/app -cf $O/app.tar . ; python3 - <<P
import tarfile,unicodedata as U
for m in tarfile.open('$O/app.tar').getmembers():
    n=m.name.split('/')[-1]
    if n not in ('.','') and not n.startswith('._'): print('   tar','NFC' if U.normalize('NFC',n)==n else 'split',n)
P
