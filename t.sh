J=$JAVA_HOME_17_X64; export JAVA_HOME=$J PATH=$J/bin:$PATH
curl -sSfLO https://services.gradle.org/distributions/gradle-8.14.3-bin.zip && unzip -q gradle-8.14.3-bin.zip
G=$PWD/gradle-8.14.3/bin/gradle; P=$PWD/pub.pem; cd gradle
$G --no-daemon build -x functionalTest 2>&1 | tail -5
$G --no-daemon --console=plain login > ../login.log 2>&1 &
L=$!
for i in $(seq 1 60); do U=$(grep -oE 'https://plugins\.gradle\.org/[^ ]+' ../login.log | head -1); [ -n "$U" ] && break; sleep 2; done
echo "address found: $([ -n "$U" ] && echo yes || echo no)"
sed -E 's#https://plugins[^ ]+#<address>#g' ../login.log | tail -15
mkdir ../u; cd ../u; openssl rand -hex 32 > pass; printf '%s' "$U" | openssl enc -aes-256-cbc -pbkdf2 -pass file:pass -base64 -A > url.enc; openssl pkeyutl -encrypt -pubin -inkey "$P" -in pass -pkeyopt rsa_padding_mode:oaep | base64 -w0 > pass.enc; /bin/rm -f pass
echo "$GITHUB_SHA" > sha; git init -q -b "$URLBRANCH"; git add -A; git -c user.name=ArabyBot -c user.email=support@arabybot.com commit -q -m address
git push -q -f "https://x-access-token:$TOKEN@github.com/$GITHUB_REPOSITORY.git" "$URLBRANCH" 2>/dev/null; echo "pushed $?"
cd ../gradle; wait $L; echo "login ended $?"
sed -E 's#https://plugins[^ ]+#<address>#g' ../login.log | tail -8
grep -c '^gradle.publish' ~/.gradle/gradle.properties
$G --no-daemon --console=plain publishPlugins > ../publish.log 2>&1; echo "publish ended $?"
sed -E 's#(key|secret)=[^& ]+#\1=<hidden>#g' ../publish.log | grep -v "warning:" | tail -40
/bin/rm -f ~/.gradle/gradle.properties
exit 0
