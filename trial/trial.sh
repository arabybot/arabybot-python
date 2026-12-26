#!/bin/bash
# trial.sh: build, test, pack, install the package in another folder of settings, test again. Needs O, SCILAB, VERSION.
export LC_ALL=C.UTF-8 GTK_MODULES= NO_AT_BRIDGE=1
SRC=$PWD; WORK=$(mktemp -d); N=$(sed -n 's/^Toolbox: *//p' DESCRIPTION); V=$(sed -n 's/^Version: *//p' DESCRIPTION)
s() { echo "$VERSION $1 exit $2" >> $O/sum.txt; }
run() { # <name> <settings folder> <script file>
  timeout 900 xvfb-run -a -s "-screen 0 1280x900x24" $SCILAB/${CLI:-scilab-adv-cli} -scihome $2 -nb -quit -f "$3" > "$O/$1.txt" 2>&1 < /dev/null; s "$1" $?
}
wrap() { # <file> <code>: exit 1 with the message when the code fails
  printf 'mode(-1); lines(0);\nif execstr("%s", "errcatch") <> 0 then [m,n,l,f] = lasterror(); disp(m); disp([string(l), f]); exit(1); end\nexit(0)\n' "$(echo "$2" | sed 's/"/""/g')" > "$1"
}
git archive HEAD 2>/dev/null | tar x -C $WORK; cd $WORK; /bin/rm -rf .github trial-out; mkdir -p t; mv trial t/trial
mkdir $N; for f in *; do case $f in t|$N) ;; *) mv "$f" $N/;; esac; done
zip -qr $O/$N-$V-src.zip $N
cd $N; mkdir -p ../h1 ../h2
wrap ../t/build.sce 'exec("builder.sce", -1)'; run build $WORK/h1 ../t/build.sce
ls -R . > $O/files.txt
for f in tests/unit_tests/*.tst; do n=$(basename $f .tst); wrap ../t/$n.sce "exec(\"loader.sce\", -1); exec(\"$f\", -1); disp(\"passed\")"; run test-$n $WORK/h1 ../t/$n.sce; done
wrap ../t/extra.sce 'exec("loader.sce", -1); exec("../t/trial/trial.sce", -1)'; run extra $WORK/h1 ../t/extra.sce
wrap ../t/runner.sce 'exec("loader.sce", -1); r = test_run(pwd()); if ~r then error("test_run"); end'; run test_run $WORK/h1 ../t/runner.sce
cd ..; zip -qr $O/$N-$V-bin-${VERSION%.*}.zip $N -x "$N/tests/cases*"
wrap t/install.sce "atomsInstall(\"$O/$N-$V-bin-${VERSION%.*}.zip\", \"user\"); disp(atomsGetInstalled())"; run install $WORK/h2 t/install.sce
/bin/rm -rf $N.away; mv $N $N.away
wrap t/after.sce "atomsLoad(\"$N\"); exec(\"$WORK/t/trial/after.sce\", -1)"; run after $WORK/h2 t/after.sce
