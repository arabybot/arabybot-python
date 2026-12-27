# files made by the pages' own code, read by the real ExifTool
export LC_ALL=C.UTF-8 TZ=UTC; [ "$(uname)" = Darwin ] && export LC_ALL=en_US.UTF-8
node js-ab.cjs fx jsab
for f in jsab/*.jpg jsab/*.mp4; do echo "-- $f"; exiftool -charset filename=utf8 -api QuickTimeUTC=1 -validate -warning -a -s -G1 -Orientation -DateTimeOriginal -CreateDate -TrackCreateDate -MediaCreateDate -Make -UserComment -ExifVersion -ImageDataHash "$f"; done
exiftool -s3 -ImageDataHash fx/plain.jpg fx/turned-le.jpg fx/plain.mp4
