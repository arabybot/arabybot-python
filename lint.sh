#!/bin/bash
# the ways to find it in a code base
O=$PWD/../out; mkdir -p css tw && cat > css/a.css <<'C'
.eyebrow { letter-spacing: .08em; text-transform: uppercase }
.title { letter-spacing: -0.02em }
.reset { letter-spacing: 0 }
.reset2 { letter-spacing: 0px !important }
.reset3{letter-spacing:normal}
.v { letter-spacing: calc(.08em * var(--tracking)) }
.px{letter-spacing:1px}
C
{ echo '$ grep'; grep -rnE 'letter-spacing: *-?[0-9.]*[1-9]' --include='*.css' css
npm install --no-save stylelint@latest > /dev/null 2>&1; npx stylelint --version
cat > .stylelintrc.json <<'J'
{ "rules": { "declaration-property-value-disallowed-list": { "letter-spacing": ["/^-?[0-9.]*[1-9]/"] } } }
J
npx stylelint css/a.css
npm install --no-save tailwindcss@latest @tailwindcss/cli@latest > /dev/null 2>&1
printf '@import "tailwindcss" source(none);\n@source inline("tracking-widest rtl:tracking-normal lg:tracking-wide [&:lang(ar)]:tracking-normal");\n' > tw/in.css
npx @tailwindcss/cli -i tw/in.css -o tw/out.css 2>&1 | head -3; grep -A60 '@layer utilities' tw/out.css | head -60
} > $O/lint.txt 2>&1
