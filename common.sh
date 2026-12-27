export O=$PWD/../out; mkdir -p $O/s; export W=$PWD
get(){ for b in https://raw.githubusercontent.com/google/fonts/main/ofl https://cdn.jsdelivr.net/gh/google/fonts@main/ofl; do curl -sL -m 40 -o $1 $b/$2; [ $(stat -c %s $1) -gt 50000 ] && return; done; }
get Amiri.ttf amiri/Amiri-Regular.ttf; get Plex.ttf ibmplexsansarabic/IBMPlexSansArabic-Regular.ttf
sudo mkdir -p /usr/local/share/fonts/ar; sudo cp Amiri.ttf Plex.ttf /usr/local/share/fonts/ar/; fc-cache -f >/dev/null 2>&1; ls -la *.ttf | awk '{print $5,$9}'
export T='السعر 1,500 جنيه على WhatsApp (خصم 10%).'
printf '%s' "$T" > t.txt
