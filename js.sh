# files made by the pages' own code, read by the real ExifTool
export LC_ALL=C.UTF-8 TZ=UTC; [ "$(uname)" = Darwin ] && export LC_ALL=en_US.UTF-8
echo "node $(node -v)"
node js-ab.cjs fx jsab
for f in jsab/*.jpg jsab/*.mp4; do echo "-- $f"; exiftool -charset filename=utf8 -api QuickTimeUTC=1 -validate -warning -a -s -G1 -Orientation -DateTimeOriginal -CreateDate -TrackCreateDate -MediaCreateDate -Make -UserComment -ExifVersion -ImageDataHash "$f"; done
exiftool -s3 -ImageDataHash fx/plain.jpg fx/turned-le.jpg fx/plain.mp4
echo "== web photos"
W="$PWD/work ah/2026"; [ -d "$W" ] || exit 0
node js-ah.mjs "$W" jsah
echo "== ExifTool on the cleaned ones"; exiftool -config ah/webphotos.config -@ ah/webphotos-check.args -common_args jsah; echo "exit $?"
exiftool -validate -warning -a -s -G1 -ext '*' jsah 2>&1 | grep -v "OK$" | head -20
for f in jsah/place.jpg jsah/rights.jpg jsah/owner.png jsah/phone.webp jsah/prompt.png jsah/credentials.jpg; do [ -f $f ] && { echo "-- $f"; exiftool -a -G1 -s --System:all --File:all --Composite:all --ICC_Profile:all --ICC-header:all --ICC-view:all --ICC-meas:all $f | cut -c1-160; }; done
for f in jsah/*; do n=$(basename "$f"); [ "$(exiftool -s3 -ImageDataHash "$f")" = "$(exiftool -s3 -ImageDataHash "$W/$n")" ] || echo "PICTURE CHANGED $n"; done; echo "pictures compared"
