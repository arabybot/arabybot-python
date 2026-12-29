mkdir -p ../out
{
node -v
( cd sdk && npm pack 2>/dev/null )
npm i -g @earendil-works/pi-coding-agent 2>&1 | tail -2
pi --version
mkdir -p ../pk && tar -xzf sdk/arabybot-sdk-1.1.0.tgz -C ../pk
pi install $(realpath ../pk/package) 2>&1 | tail -5
echo "LIST:"; pi list 2>&1 | tail -8
node s.mjs
} 2>&1 | tee ../out/sum.txt
true
