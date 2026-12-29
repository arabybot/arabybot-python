#!/usr/bin/env bash
# The real ExifTool on files named as WhatsApp names them: bash tests/test.sh
set -u
cd "$(dirname "$0")/.."
export TZ=UTC
work=$(mktemp -d); mkdir -p "$work/plain" "$work/chat"
p=$work/plain c=$work/chat f=tests/files bad=0
cp $f/plain.jpg "$p/IMG-20210628-WA0074.jpg"
cp $f/plain.png "$p/IMG-20261227-WA0002.png"
cp $f/plain.webp "$p/STK-20261227-WA0003.webp"
cp $f/plain.mp4 "$p/VID-20261227-WA0004.mp4"
cp $f/plain.opus "$p/PTT-20261227-WA0005.opus"
cp $f/plain.m4a "$p/AUD-20261227-WA0006.m4a"
cp $f/plain.jpg "$p/WhatsApp Image 2026-12-27 at 2.05.33 PM.jpeg"
cp $f/plain.jpg "$p/WhatsApp Image 1447-05-14 at 09.56.01_988375b7.jpg"
cp $f/plain.jpg "$p/IMG-20261227-WA0008.jpg"
exiftool -q -overwrite_original "-DateTimeOriginal=2019:01:02 03:04:05" "$p/IMG-20261227-WA0008.jpg"
cp $f/plain.jpg "$c/IMG-20261227-WA0012.jpg"; cp $f/plain.jpg "$c/IMG-20261227-WA0013.jpg"
printf '27/12/2026, 14:05 - Sara: IMG-20261227-WA0012.jpg (file attached)\n27/12/2026, 14:05 - Sara: IMG-20261227-WA0013.jpg (file attached)\n' > "$c/_chat.txt"

touch -d '2026-12-29 08:09:10' "$p/PTT-20261227-WA0005.opus"
exiftool -q -csv -r -ext "*" -FileModifyDate "$work" > "$work.csv"
before=$(cat "$p"/* "$c"/* | cksum)
exiftool -config whatsapp.config -@ whatsapp-look.args -common_args "$work"
[ "$before" = "$(cat "$p"/* "$c"/* | cksum)" ] || { echo "looking changed a file"; bad=1; }
exiftool -config whatsapp.config -@ whatsapp-dates.args -common_args "$work"

is() { # file, tag, expected
  got=$(exiftool -s3 -api QuickTimeUTC=1 -d '%Y-%m-%d %H:%M:%S' "-$2" "$1")
  if [ "$got" = "$3" ]; then echo "ok    ${1##*/}  $2  $got"; else echo "WRONG ${1##*/}  $2  got '$got', want '$3'"; bad=1; fi
}
is "$p/IMG-20210628-WA0074.jpg" DateTimeOriginal "2021-06-28 12:01:14"
is "$p/IMG-20261227-WA0002.png" DateTimeOriginal "2026-12-27 12:00:02"
is "$p/STK-20261227-WA0003.webp" CreateDate "2026-12-27 12:00:03"
is "$p/VID-20261227-WA0004.mp4" TrackCreateDate "2026-12-27 12:00:04"
is "$p/PTT-20261227-WA0005.opus" FileModifyDate "2026-12-27 12:00:05"
is "$p/AUD-20261227-WA0006.m4a" CreateDate "2026-12-27 12:00:06"
is "$p/WhatsApp Image 2026-12-27 at 2.05.33 PM.jpeg" DateTimeOriginal "2026-12-27 14:05:33"
is "$p/WhatsApp Image 1447-05-14 at 09.56.01_988375b7.jpg" DateTimeOriginal "2025-11-05 09:56:01"
is "$p/IMG-20261227-WA0008.jpg" DateTimeOriginal "2019-01-02 03:04:05"
is "$c/IMG-20261227-WA0012.jpg" DateTimeOriginal "2026-12-27 14:05:00"
is "$c/IMG-20261227-WA0013.jpg" DateTimeOriginal "2026-12-27 14:05:01"
[ -e "$p/IMG-20210628-WA0074.jpg_original" ] || { echo "WRONG no copy of the photo"; bad=1; }
[ -e "$p/PTT-20261227-WA0005.opus_original" ] && { echo "WRONG the voice note has a copy now: say so in the README"; bad=1; }
exiftool -q -csv="$work.csv" -r -ext "*" "$work"
is "$p/PTT-20261227-WA0005.opus" FileModifyDate "2026-12-29 08:09:10"
exit $bad
