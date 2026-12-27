. ./common.sh; sudo apt-get update >/dev/null 2>&1; sudo apt-get install -y poppler-utils php-imagick php-gd ruby ruby-dev >/dev/null 2>&1; php --version | head -1
timeout 200 composer require -q --no-interaction dompdf/dompdf mpdf/mpdf tecnickcom/tcpdf 2>&1 | tail -2 | cut -c1-300
for k in gd imagick dompdf mpdf tcpdf tcpdf_dejavu; do echo "-- $k"; timeout 90 php p.php $k 2>&1 | grep -v Deprecated | tail -3 | cut -c1-260; done
sudo gem install prawn matrix 2>&1 | tail -1; ruby pr.rb 2>&1 | tail -3
( cd g; go version; go mod init x >/dev/null 2>&1; timeout 200 go mod tidy 2>&1 | grep -iE 'err' | head; go list -m github.com/fogleman/gg github.com/go-pdf/fpdf github.com/signintech/gopdf; timeout 200 go run . 2>&1 | tail -6 )
( cd j; java -version 2>&1 | head -1; timeout 400 mvn -q -B compile exec:java -Dexec.mainClass=Main 2>&1 | tail -14 | cut -c1-260; mvn -q -B dependency:list -DoutputFile=/tmp/dl >/dev/null 2>&1; grep -oE '(pdfbox|openpdf|jfreechart|kernel):jar:[^:]*' /tmp/dl )
( cd cs; dotnet --version; dotnet new console --force -n cs -o . >/dev/null 2>&1; git checkout Program.cs 2>/dev/null; \cp -f ../Program.cs.keep Program.cs; for p in SkiaSharp SkiaSharp.NativeAssets.Linux.NoDependencies QuestPDF PDFsharp; do timeout 100 dotnet add package $p 2>&1 | grep -iE "error|version '" | tail -1 | cut -c1-200; done; timeout 200 dotnet run 2>&1 | tail -8 | cut -c1-260 )
cd $O/s; for f in *.pdf; do pdftoppm -r 160 -singlefile -png $f ${f%.pdf}; done; ls; true
