mkdir -p ../out ../pk ../app
{
npm i -g @earendil-works/pi-coding-agent 2>&1 | tail -1
tar -xzf pkgs/fix-arabic-text-1.2.0.tgz -C ../pk
pi install $(realpath ../pk/package) 2>&1 | tail -1
node s.mjs
echo "== intent validate"
( cd ../pk/package && npx -y @tanstack/intent@latest maintainer validate 2>&1 | tail -12 )
T=$(realpath pkgs/fix-arabic-text-1.2.0.tgz)
( cd ../app && npm init -y >/dev/null && npm i "$T" 2>&1 | tail -1; npx -y @tanstack/intent@latest list 2>&1 | head -12; printf 'id,name\n1,Ø§Ù„Ø³Ù„Ø§Ù…\n' > damaged.csv; npx fix-arabic-text damaged.csv )
} 2>&1 | tee ../out/sum.txt
true
