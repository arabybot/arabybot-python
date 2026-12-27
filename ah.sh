# the real ExifTool with the settings for web photos: bash ah.sh
export LC_ALL=C.UTF-8 TZ=UTC; [ "$(uname)" = Darwin ] && export LC_ALL=en_US.UTF-8
E=exiftool; echo "ExifTool $($E -ver) on $(uname -s)"
W="$PWD/work ah"; mkdir -p "$W/2026/صور"; P="$W/2026"
mk() { cp "fx/plain.$2" "$P/$1.$2"; shift 2; }
put() { local f="$1"; shift; $E -q -m -overwrite_original "$@" "$P/$f"; }
mk clean jpg
mk rights jpg; put rights.jpg -Copyright='(c) Shop' -Artist='Studio' -XMP-dc:Description='A chair' -XMP-iptcExt:DigitalSourceType=http://cv.iptc.org/newscodes/digitalsourcetype/trainedAlgorithmicMedia
mk place jpg; put place.jpg -GPSLatitude=30.0444 -GPSLatitudeRef=N -GPSLongitude=31.2357 -GPSLongitudeRef=E -Orientation#=6 -Copyright='(c) Shop' -XMP-dc:Creator='Studio' -XMP-dc:Rights='(c) Shop' -XMP-xmpRights:WebStatement=https://example.com/licence -XMP-iptcExt:DigitalSourceType=http://cv.iptc.org/newscodes/digitalsourcetype/digitalCapture -IPTC:Credit='Shop' -IPTC:CopyrightNotice='© محل' -codedcharacterset=utf8 -XMP-iptcCore:AltTextAccessibility='كرسي' '-icc_profile<=fx/srgb.icc'
mk south jpg; put south.jpg -XMP:GPSLatitude=-33.9249 -XMP:GPSLongitude=-18.4241
mk zero jpg; put zero.jpg -GPSLatitude=0 -GPSLatitudeRef=N -GPSLongitude=0 -GPSLongitudeRef=E
mk serial jpg; put serial.jpg -EXIF:SerialNumber=00482913 -EXIF:LensSerialNumber=77
mk nothing jpg; put nothing.jpg -EXIF:SerialNumber=0 -EXIF:OwnerName=' ' -Model='iPhone 17'
mk owner png; put owner.png -EXIF:OwnerName='Omar Ali'
mk phone webp; put phone.webp -EXIF:Model='iPhone 17' -EXIF:DateTimeOriginal='2026:12:27 14:05:33'
mk people jpg; put people.jpg -XMP-iptcExt:PersonInImage='Omar' -XMP-iptcExt:PersonInImage='سارة'
mk address jpg; put address.jpg -IPTC:Sub-location='12 Nile Street'
mk folder jpg; put folder.jpg '-XMP-xmpMM:DerivedFrom={FilePath=C:\Users\omar\Desktop\new.psd}'
cp fx/prompt.png "$P/prompt.png"
for f in cropped uncropped; do cp fx/$f.jpg "$P/$f.jpg"; put $f.jpg -ExifImageWidth=4000 -ExifImageHeight=3000 "-ThumbnailImage<=fx/thumb.jpg"; done
mk motion jpg; put motion.jpg -XMP-GCamera:MotionPhoto=1; cat fx/plain.mp4 >> "$P/motion.jpg"
curl -sL -m 60 -o fx/c2pa.jpg https://raw.githubusercontent.com/c2pa-org/public-testfiles/main/legacy/1.4/image/jpeg/truepic-20230212-camera.jpg; [ -s fx/c2pa.jpg ] && cp fx/c2pa.jpg "$P/credentials.jpg" && put credentials.jpg -EXIF:OwnerName=Omar
cp fx/aimark.jpg "$P/aimark.jpg"; put aimark.jpg -GPSLatitude=30.0444 -GPSLatitudeRef=N -GPSLongitude=31.2357 -GPSLongitudeRef=E
cp "$P/place.jpg" "$P/صور/مكان.jpg"
sum() { for f in "$P"/*.*; do case "$f" in *_original) ;; *) $E -s3 -ImageDataHash "$f";; esac; done | sort | (md5sum 2>/dev/null || md5) | cut -c1-32; }
B=$(sum)
cd ah
echo "== check"; $E -config webphotos.config -@ webphotos-check.args -common_args "$W" 2>&1 | sed "s#$W##;s#.*work ah##" | sort; $E -config webphotos.config -@ webphotos-check.args -common_args "$W" > /dev/null 2>&1; echo "exit $?"
echo "== clean"; $E -config webphotos.config -@ webphotos-clean.args -common_args "$W" 2>&1
echo "== check again"; $E -config webphotos.config -@ webphotos-check.args -common_args "$W" 2>&1; echo "exit $?"
echo "== kept"; $E -a -G1 -s --System:all --File:all --Composite:all --ICC_Profile:all --ICC-header:all --ICC-view:all --ICC-meas:all "$P/place.jpg"; $E -s -ICC_Profile:ProfileDescription "$P/place.jpg"
echo "== phone"; $E -a -G1 -s --System:all --File:all --Composite:all --ExifTool:all "$P/phone.webp"
echo "== prompt"; $E -a -G1 -s --System:all --File:all --Composite:all --ExifTool:all "$P/prompt.png"
echo "== motion"; ls -l "$P/motion.jpg" "$P/motion.jpg_original" | awk '{print $5}'; $E -a -G1 -s --System:all --File:all --Composite:all --ExifTool:all "$P/motion.jpg"
echo "== AI mark"; $E -a -G1 -s -DigitalSourceType -ActionsDigitalSourceType -GPSPosition "$P/aimark.jpg_original" "$P/aimark.jpg"
echo "== credentials"; $E -a -G1 -s -DigitalSourceType -ActionsDigitalSourceType -JUMBF:all "$P/credentials.jpg" "$P/credentials.jpg_original" 2>/dev/null | cut -c1-200 | head -20
cd ..; [ "$B" = "$(sum)" ] && echo "pictures unchanged" || echo "PICTURES CHANGED"
echo "== undo"; $E -q -restore_original -r "$W" 2>&1; $E -s3 -GPSPosition "$P/place.jpg"
