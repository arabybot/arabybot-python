#!/bin/bash
# every case drawn by the real programs
mkdir -p report; echo '{"args":["--no-sandbox"],"executablePath":"/usr/bin/google-chrome"}' > pp.json
dot -V 2>&1; npx mmdc --version
one() { n=$(basename "$1"); if npx mmdc -q -p pp.json -b white -s 2 -i "$1" -o "report/$n.png" > "report/$n.log" 2>&1 && ! grep -qi "error" "report/$n.log"; then echo "ok $n"; else echo "FAIL $n $(head -c 600 "report/$n.log")"; fi; }
export -f one
ls cases/*.mmd | xargs -P 4 -I{} bash -c 'one {}'
npx mmdc -q -p pp.json -b white -i cases/odd-en.mmd -o report/odd-en.svg; grep -o "Unsupported markdown[^<]*" report/odd-en.svg
for f in cases/*.dot; do n=$(basename "$f"); if dot -Tpng -Gdpi=110 "$f" -o "report/$n.png" 2> "report/$n.log" && ! [ -s "report/$n.log" ]; then echo "ok $n"; else echo "FAIL $n $(head -c 400 "report/$n.log")"; fi; done
