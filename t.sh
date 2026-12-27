export O=$PWD/../out; mkdir -p $O/s f; W=$PWD/w
sudo apt-get install -y poppler-utils >/dev/null 2>&1; B=https://raw.githubusercontent.com
curl -sL -o f/NotoNaskh-hinted.ttf "$B/notofonts/notofonts.github.io/main/fonts/NotoNaskhArabic/hinted/ttf/NotoNaskhArabic-Regular.ttf"
curl -sL -o f/NotoNaskh-full.ttf "$B/notofonts/notofonts.github.io/main/fonts/NotoNaskhArabic/full/ttf/NotoNaskhArabic-Regular.ttf"
curl -sL -o f/NotoNaskh-gfvar.ttf "$B/google/fonts/main/ofl/notonaskharabic/NotoNaskhArabic%5Bwght%5D.ttf"
curl -sL -o f/Amiri.ttf "$B/google/fonts/main/ofl/amiri/Amiri-Regular.ttf"
curl -sL -o f/Cairo-var.ttf "$B/google/fonts/main/ofl/cairo/Cairo%5Bslnt%2Cwght%5D.ttf"
curl -sL -o f/Tajawal.ttf "$B/google/fonts/main/ofl/tajawal/Tajawal-Regular.ttf"
curl -sL -o f/NotoSansArabic-gfvar.ttf "$B/google/fonts/main/ofl/notosansarabic/NotoSansArabic%5Bwdth%2Cwght%5D.ttf"
cp w/IBMPlexSansArabic-Regular.ttf f/; ls -la f | cut -c24-90
python3 -m venv v; ./v/bin/pip -q install fpdf2 uharfbuzz 2>&1|tail -1; ./v/bin/python w/g.py $O/s/rel.pdf
git clone -q --depth 1 https://github.com/py-pdf/fpdf2 r; python3 -m venv v2; ./v2/bin/pip -q install ./r uharfbuzz 2>&1|tail -1; ./v2/bin/python w/g.py $O/s/master.pdf
cd $O/s; for f in rel master; do pdftoppm -r 90 -png $f.pdf $f; done; ls; true
