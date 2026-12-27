export DEBIAN_FRONTEND=noninteractive; apt-get -qq update >/dev/null 2>&1; apt-get -qq install -y squid apache2-utils expect >/dev/null 2>&1
P=Mona-2026-proxy; H=$(find / -name basic_ncsa_auth -type f 2>/dev/null | head -1); F=/etc/squid/passwords
ask() { expect -c "log_user 1; spawn $*; expect -re {assword} { send \"$P\r\" }; expect -re {assword} { send \"$P\r\" }; expect eof" 2>&1 | tail -2; }
echo "== the three commands of the new text, asked for the password"; ask htpasswd -c $F mona; ls -l $F; ask htpasswd $F omar; cut -c1-14 $F; ask htpasswd $F omar; wc -l < $F
echo "== -i"; printf '%s\n' $P | htpasswd -i $F sara; for u in mona omar sara; do printf '%s %s\n' $u $P | $H $F; done
echo "== a line pasted from the page"; cat /w/ours.txt >> $F; for u in t_bcrypt t_apr1 t_sha; do echo "$u $(printf '%s %s\n' $u $P | $H $F)"; done
htpasswd -D $F mona; cut -d: -f1 $F | tr '\n' ' '; echo; echo "== DES, 8 letters"; htpasswd -bd $F des8 abcdefgh 2>&1; printf 'des8 abcdefgh\n' | $H $F
