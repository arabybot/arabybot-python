. ./common.sh; sudo apt-get update >/dev/null 2>&1; sudo apt-get install -y poppler-utils php-gd php-mbstring php-xml php-curl php-zip libharfbuzz0b >/dev/null 2>&1
timeout 200 composer require -q --no-interaction dompdf/dompdf mpdf/mpdf tecnickcom/tcpdf khaled.alshamaa/ar-php 2>&1 | tail -2 | cut -c1-300
for k in dompdf mpdf_auto mpdf_dejavu mpdf_amiri mpdf_plex mpdf_noto tcpdf tcpdf_dejavu arphp_gd; do echo "-- $k"; timeout 90 php p.php $k 2>&1 | grep -v '^#' | head -5 | cut -c1-300; done
( cd g; go mod init x >/dev/null 2>&1; timeout 200 go mod tidy >/dev/null 2>&1; timeout 200 go run . 2>&1 | tail -4 )
( cd j; timeout 400 mvn -q -B compile exec:java -Dexec.mainClass=Main 2>&1 | tail -8 | cut -c1-260 )
( cd cs; dotnet new console --force -n cs -o . >/dev/null 2>&1; \cp -f ../Program.cs.keep Program.cs; for p in SkiaSharp SkiaSharp.NativeAssets.Linux.NoDependencies SkiaSharp.HarfBuzz HarfBuzzSharp.NativeAssets.Linux QuestPDF SixLabors.ImageSharp.Drawing; do timeout 100 dotnet add package $p 2>&1 | grep -oiE "error.*|package '.*version '[^']*'" | tail -1 | cut -c1-160; done; timeout 200 dotnet run 2>&1 | grep -v warning | tail -8 | cut -c1-260 )
cd $O/s; for f in *.pdf; do pdftoppm -r 160 -singlefile -png $f ${f%.pdf}; done; ls | tr '\n' ' '; true
