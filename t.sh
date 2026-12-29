mkdir -p ../out ../pk ../app
{
( cd sdk && npm test 2>&1 | grep -E '^. (pass|fail)' ; npm pack 2>/dev/null )
npm i -g @earendil-works/pi-coding-agent 2>&1 | tail -1
tar -xzf sdk/arabybot-sdk-1.1.0.tgz -C ../pk
pi install $(realpath ../pk/package) 2>&1 | tail -1
node s.mjs
echo "== intent validate"
( cd ../pk/package && npx -y @tanstack/intent@latest --version; npx -y @tanstack/intent@latest validate 2>&1 | tail -25 )
echo "== a project that installs the package"
T=$(realpath sdk/arabybot-sdk-1.1.0.tgz)
( cd ../app && npm init -y >/dev/null && npm i "$T" 2>&1 | tail -2; npx -y @tanstack/intent@latest list 2>&1 | tail -25 )
} 2>&1 | tee ../out/sum.txt
true
