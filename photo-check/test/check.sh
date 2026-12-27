#!/usr/bin/env bash
# The real ExifTool on photos that tell something, and on photos that do not: bash test/check.sh
set -u
cd "$(dirname "$0")/.."
work=$(mktemp -d); f=test/files bad=0
put() { cp "$f/$1" "$work/$2"; shift; local n=$1; shift; exiftool -q -m -overwrite_original "$@" "$work/$n"; }
cp $f/plain.jpg "$work/clean.jpg"
put plain.jpg rights.jpg -Copyright='(c) Shop' -Artist=Studio -XMP-iptcExt:DigitalSourceType=http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia
put plain.jpg place.jpg -GPSLatitude=30.0444 -GPSLatitudeRef=N -GPSLongitude=31.2357 -GPSLongitudeRef=E -Orientation#=6 -Copyright='(c) Shop'
put plain.jpg xmp-place.jpg -XMP:GPSLatitude=-33.9249 -XMP:GPSLongitude=-18.4241
put plain.jpg serial.jpg -EXIF:SerialNumber=00482913
put plain.webp phone.webp -EXIF:Model='iPhone 17' -EXIF:DateTimeOriginal='2026:12:27 14:05:33'
put plain.jpg people.jpg -XMP-iptcExt:PersonInImage=Omar
put cropped.jpg cropped.jpg -ExifImageWidth=4000 -ExifImageHeight=3000 "-ThumbnailImage<=$f/thumb.jpg"
put aimark.jpg aimark.jpg -GPSLatitude=30.0444 -GPSLatitudeRef=N -GPSLongitude=31.2357 -GPSLongitudeRef=E
cp $f/prompt.png "$work/prompt.png"
cp $f/plain.jpg "$work/motion.jpg"; cat $f/plain.mp4 >> "$work/motion.jpg"; exiftool -q -m -overwrite_original -XMP-GCamera:MotionPhoto=1 "$work/motion.jpg"

told=$(exiftool -config webphotos.config -@ webphotos-check.args -common_args "$work"); code=$?
echo "$told"
[ $code = 0 ] || { echo "WRONG: the check must end with 0 when it found something, not $code"; bad=1; }
for n in place xmp-place serial phone people cropped aimark prompt motion; do echo "$told" | grep -q "/$n\." || { echo "WRONG: $n was not reported"; bad=1; }; done
for n in clean rights; do echo "$told" | grep -q "/$n\." && { echo "WRONG: $n was reported"; bad=1; }; done

exiftool -config webphotos.config -@ webphotos-clean.args -common_args "$work" > /dev/null 2>&1
exiftool -config webphotos.config -@ webphotos-check.args -common_args "$work" && { echo "WRONG: something is left"; bad=1; }
is() { got=$(exiftool -s3 "$2" "$work/$1"); [ "$got" = "$3" ] || { echo "WRONG: $1 $2 is '$got', want '$3'"; bad=1; }; }
is place.jpg -Copyright "(c) Shop"
is place.jpg -Orientation "Rotate 90 CW"
is place.jpg -GPSPosition ""
is rights.jpg -Artist Studio
is aimark.jpg -XMP-iptcExt:DigitalSourceType http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia
[ $bad = 0 ] && echo "all right"
exit $bad
