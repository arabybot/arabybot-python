export O=$PWD/../out; mkdir -p $O/s; export W=$PWD; B=https://raw.githubusercontent.com/google/fonts/main/ofl
curl -sL -o Amiri.ttf $B/amiri/Amiri-Regular.ttf; curl -sL -o Noto.ttf "$B/notonaskharabic/NotoNaskhArabic%5Bwght%5D.ttf"; curl -sL -o Plex.ttf $B/ibmplexsansarabic/IBMPlexSansArabic-Regular.ttf
sudo mkdir -p /usr/local/share/fonts/ar; sudo cp Amiri.ttf Noto.ttf Plex.ttf /usr/local/share/fonts/ar/; fc-cache -f >/dev/null 2>&1; ls -la *.ttf | awk '{print $5,$9}'
export T='السعر 1,500 جنيه على WhatsApp (خصم 10%).'
printf '%s' "$T" > t.txt
