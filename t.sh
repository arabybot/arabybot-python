mkdir -p ../out/p
for N in araby-pixel-font rack-kufi-font; do echo "== sbolint $N"; docker run --rm -v "$PWD:/work" -w /work aclemons/sbo-maintainer-tools:0.9.11 sbolint "$N"; echo "exit $?"; done
docker run --rm -e LANG=en_US.UTF-8 -v "$PWD:/work" -v "$PWD/../out/p:/out" -v "$PWD/in.sh:/in.sh" aclemons/slackware:15.0-full bash /in.sh
echo "== sbopkglint"; docker run --rm -v "$PWD/../out/p:/out" aclemons/sbo-maintainer-tools:0.9.11 bash -c 'for p in /out/*.tgz; do sbopkglint $p; echo "$p exit $?"; done'
sudo chown -R $(id -u) ../out/p; tail -3 ../out/p/*-build.log; ls -la ../out/p
