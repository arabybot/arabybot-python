O=$PWD/../out; mkdir -p $O/s; cd "$(dirname "$0")"
sudo apt-get update -qq > /dev/null 2>&1; sudo apt-get install -y -qq libharfbuzz-dev libharfbuzz-bin fonts-dejavu-core fonts-noto-core pkg-config gcc > /dev/null 2>&1
( pkg-config --modversion harfbuzz; F=$(fc-list | grep -i 'DejaVuSans.ttf' | cut -d: -f1 | head -1); echo "$F"; gcc ex.c -o ex $(pkg-config --cflags --libs harfbuzz) && for t in 'السعر 250 جنيه' 'واتساب WhatsApp 250' '250 جنيه' 'WhatsApp واتساب'; do echo "$t"; ./ex "$F" "$t"; done
hb-view --font-size=48 --output-file=$O/s/hb.png "$F" 'السعر 250 جنيه على WhatsApp' ) > $O/sum.txt 2>&1; true
