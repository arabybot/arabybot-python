env | grep "^JAVA_HOME"
J=$JAVA_HOME_17_X64; export JAVA_HOME=$J PATH=$J/bin:$PATH
curl -sSfLO https://services.gradle.org/distributions/gradle-8.14.3-bin.zip && unzip -q gradle-8.14.3-bin.zip
G=$PWD/gradle-8.14.3/bin/gradle; $G --version | grep -E "^Gradle|JVM"
cd gradle; $G --no-daemon build -PgradleVersions=7.6.4,8.14.3,9.2.1 2>&1 | tail -150
mkdir -p ../../out; cp build/libs/*.jar ../../out/ 2>/dev/null; ls -la build/libs
exit 0
