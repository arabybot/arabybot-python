# the real ExifTool with the WhatsApp settings: bash ab.sh
export LC_ALL=C.UTF-8 TZ=UTC; [ "$(uname)" = Darwin ] && export LC_ALL=en_US.UTF-8
E=exiftool; echo "ExifTool $($E -ver) on $(uname -s)"
W="$PWD/work ab"; mkdir -p "$W/chat صور" "$W/plain"; P="$W/plain"; C="$W/chat صور"
cp fx/plain.jpg "$P/IMG-20210628-WA0074.jpg"
cp fx/plain.png "$P/IMG-20261227-WA0002.png"
cp fx/plain.webp "$P/STK-20261227-WA0003.webp"
cp fx/plain.mp4 "$P/VID-20261227-WA0004.mp4"
cp fx/plain.opus "$P/PTT-20261227-WA0005.opus"
cp fx/plain.m4a "$P/AUD-20261227-WA0006.m4a"
cp fx/plain.pdf "$P/DOC-20261227-WA0007.pdf"
printf 'a,b\n1,2\n' > "$P/DOC-20261227-WA0009.csv"; printf 'BEGIN:VCARD\nVERSION:3.0\nFN:Sara\nEND:VCARD\n' > "$P/DOC-20261227-WA0010.vcf"; : > "$P/.nomedia"; head -c 3000 /dev/urandom > "$P/Thumbs.db"; mkdir -p "$P/Voice Notes/202652"; cp fx/plain.opus "$P/Voice Notes/202652/PTT-20261227-WA0011.opus"
cp fx/plain.jpg "$P/WhatsApp Image 2026-12-27 at 2.05.33 PM.jpeg"
cp fx/plain.jpg "$P/صورة واتساب بتاريخ 1447-05-14 في 09.56.01_988375b7.jpg"
cp fx/plain.jpg "$P/holiday.jpg"
cp fx/plain.jpg "$P/IMG-20261227-WA0008.jpg"; $E -q -overwrite_original "-DateTimeOriginal=2019:01:02 03:04:05" "$P/IMG-20261227-WA0008.jpg"
cp fx/plain.jpg "$C/IMG-20261227-WA0012.jpg"; cp fx/plain.jpg "$C/IMG-20261227-WA0013.jpg"; cp fx/plain.mp4 "$C/VID-20261227-WA0014.mp4"
printf '27/12/2026, 14:05 - Sara: IMG-20261227-WA0012.jpg (file attached)\n27/12/2026, 14:05 - Sara: IMG-20261227-WA0013.jpg (file attached)\n27/12/2026, 21:09 - Sara: VID-20261227-WA0014.mp4 (file attached)\n' > "$C/_chat.txt"
cd ab
echo "== look"; $E -config whatsapp.config -@ whatsapp-look.args -common_args "$W" 2>&1 | sort
echo "== write"; $E -config whatsapp.config -@ whatsapp-dates.args -common_args "$W" 2>&1
echo "== after"
$E -config whatsapp.config -r -charset filename=utf8 -api QuickTimeUTC=1 --ext txt -d '%Y-%m-%d %H:%M:%S' -p '$FileName | orig ${DateTimeOriginal;} | made ${CreateDate;} | track ${TrackCreateDate;} | file ${FileModifyDate;}' -api MissingTagValue=- -f "$W" 2>&1 | grep -v _original | sort
echo "== twice"; $E -config whatsapp.config -@ whatsapp-dates.args -common_args "$W" 2>&1
echo "== one line"; mkdir -p "$W/one"; cp ../fx/plain.jpg "$W/one/IMG-20261227-WA0021.jpg"; $E -config whatsapp.config "-AllDates<WhatsAppDate" "$W/one"; $E -s -time:all -G1 "$W/one/IMG-20261227-WA0021.jpg" | grep -v System
echo "== undo"; $E -q -charset filename=utf8 -restore_original -r "$W" 2>&1; $E -charset filename=utf8 -s3 -DateTimeOriginal "$P/IMG-20210628-WA0074.jpg"; ls "$P" | grep -c _original
