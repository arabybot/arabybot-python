#!/bin/bash
# one.sh <name>: the whole howto on one system
N=$1; W=$(mktemp -d); cp gpg.php try.php $W/; cd $W; export LC_ALL=C.UTF-8
echo "##### $N"; . /etc/os-release; echo "$PRETTY_NAME"; gpg --version | head -2; php -v | head -1; php -m | grep -i gnupg || echo "no PECL gnupg"
PC=$W/pc; SRV=$W/srv; mkdir -m 700 $PC $SRV; mkdir data
echo "== the pair is made on the PC"; gpg --homedir $PC --batch --passphrase '' --quick-generate-key 'Site backup <backup@example.com>' default default 2y 2>&1 | tail -3
F=$(gpg --homedir $PC --batch --with-colons --list-keys | awk -F: '/^fpr/{print $10;exit}'); echo "fpr $F"; gpg --homedir $PC --list-keys 2>/dev/null
gpg --homedir $PC --armor --export $F > backup-public.asc
echo "== import on the server"; gpg --homedir $SRV --batch --import backup-public.asc 2>&1
echo "== without trust-model"; echo x | gpg --homedir $SRV --batch --no-tty -r $F -o a.gpg --encrypt 2>&1; echo "exit $?"
echo "== php"; php try.php $SRV $F $W/data 2>&1
echo "== decrypt on the server must fail"; gpg --homedir $SRV --batch -d data/big.bin.gpg 2>&1 >/dev/null | tail -3; echo "exit ${PIPESTATUS[0]}"
echo "== decrypt on the PC"; gpg --homedir $PC --batch -o data/back.bin -d data/big.bin.gpg 2>&1; cmp data/back.bin data/big.bin && echo SAME; gpg --homedir $PC --batch -d data/text.asc 2>/dev/null | head -2
echo "== backup pipe"; printf 'create table a(b int);\n' > dump.sql; ( set -o pipefail; umask 077; cat dump.sql | gzip | gpg --homedir $SRV --batch --no-tty --trust-model always -r $F -o shop.sql.gz.gpg --encrypt; echo "exit $?"; ls -l shop.sql.gz.gpg | cut -c1-10 ); gpg --homedir $PC --batch -d shop.sql.gz.gpg 2>/dev/null | gunzip
echo "== second run, file exists"; echo x | gpg --homedir $SRV --batch --no-tty --trust-model always -r $F -o shop.sql.gz.gpg --encrypt 2>&1; echo "exit $?"
echo "== open home folder"; chmod 755 $SRV; echo x | gpg --homedir $SRV --batch --no-tty --trust-model always -r $F -o c.gpg --encrypt 2>&1; echo "exit $?"; chmod 700 $SRV
echo "== home not there"; echo x | gpg --homedir /nonexistent/x --batch --no-tty --trust-model always -r $F -o d.gpg --encrypt 2>&1; echo "exit $?"
echo "== signatures: the right key, another key in the ring"; echo hello > f.txt; gpg --homedir $PC --batch -o f.sig --detach-sign f.txt 2>&1; O=$W/oth; mkdir -m 700 $O; gpg --homedir $O --batch --passphrase '' --quick-generate-key 'Somebody else <else@example.com>' default default 1y 2>/dev/null; gpg --homedir $O --armor --export > oth.asc; gpg --homedir $SRV --batch --import oth.asc 2>/dev/null; gpg --homedir $O --batch -o g.sig --detach-sign f.txt 2>/dev/null
gpg --homedir $SRV --batch --verify g.sig f.txt 2>&1; echo "plain exit code for a stranger's signature: $?"
cat > v.php <<'P'
<?php require 'gpg.php'; [, $h, $f] = $argv; foreach (['f.sig' => true, 'g.sig' => false] as $s => $want) echo $s, ' ', gpg_signed_by('f.txt', $s, $f, $h) === $want ? 'ok' : 'FAIL', "\n"; file_put_contents('f2.txt', "hellO\n"); echo 'changed file ', gpg_signed_by('f2.txt', 'f.sig', $f, $h) === false ? 'ok' : 'FAIL', "\n";
P
php v.php $SRV $F
echo "== expired key"; E=$W/exp; mkdir -m 700 $E; gpg --homedir $E --batch --passphrase '' --faked-system-time 20240101T000000 --quick-generate-key 'Old <old@example.com>' default default 30d 2>/dev/null; gpg --homedir $E --armor --export > exp.asc; X=$(gpg --homedir $E --batch --with-colons --list-keys 2>/dev/null | awk -F: '/^fpr/{print $10;exit}'); gpg --homedir $SRV --batch --import exp.asc 2>/dev/null; echo x | gpg --homedir $SRV --batch --no-tty --trust-model always -r $X -o e.gpg --encrypt 2>&1; echo "exit $?"
echo "== new date on the PC, import again"; gpg --homedir $E --batch --passphrase '' --quick-set-expire $X 2y 2>&1; gpg --homedir $E --batch --passphrase '' --quick-set-expire $X 2y '*' 2>&1; gpg --homedir $E --armor --export > exp.asc;  gpg --homedir $SRV --batch --import exp.asc 2>&1; echo x | gpg --homedir $SRV --batch --no-tty --trust-model always -r $X -o e2.gpg --encrypt 2>&1; echo "exit $?"
echo "== long home path"; L=$W/$(printf 'l%.0s' $(seq 1 90)); mkdir -m 700 $L; gpg --homedir $L --batch --import backup-public.asc 2>&1; echo x | gpg --homedir $L --batch --no-tty --trust-model always -r $F -o l.gpg --encrypt 2>&1; echo "exit $?"
echo "== no HOME at all"; echo x | env -i PATH=$PATH gpg --batch --no-tty --trust-model always -r $F -o n.gpg --encrypt 2>&1; echo "exit $?"
echo "== signing with a password protected key, no terminal"; Q=$W/pw; mkdir -m 700 $Q; gpg --homedir $Q --batch --passphrase 'secret words' --quick-generate-key 'Pw <pw@example.com>' default default 1y 2>/dev/null; gpgconf --homedir $Q --kill gpg-agent 2>/dev/null; gpg --homedir $Q --batch --no-tty -o p1.sig --detach-sign f.txt 2>&1 < /dev/null; echo "exit $?"; echo 'secret words' | gpg --homedir $Q --batch --no-tty --pinentry-mode loopback --passphrase-fd 0 -o p2.sig --detach-sign f.txt 2>&1; echo "exit $?"
