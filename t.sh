O=$PWD/../out; mkdir -p $O/dox; sudo apt-get update -qq >/dev/null 2>&1; sudo apt-get install -y -qq graphviz libclang1-18 imagemagick >/dev/null 2>&1
convert -size 200x80 xc:steelblue src/chart.png
for v in 1.9.1 1.9.8 1.12.0 1.18.0; do
  u=https://github.com/doxygen/doxygen/releases/download/Release_$(echo $v | tr . _)/doxygen-$v.linux.bin.tar.gz
  curl -sfL -o d.tgz $u || curl -sfL -o d.tgz https://www.doxygen.nl/files/doxygen-$v.linux.bin.tar.gz || { echo "$v no file"; continue; }
  mkdir -p b-$v; tar xzf d.tgz -C b-$v --strip-components=1; D=$PWD/b-$v/bin/doxygen; echo "$v: $($D -v 2>&1 | head -1)"
  for t in tree flat; do for l in Arabic English; do [ $l = English ] && [ $v$t != 1.18.0tree ] && continue
    $D -g d.cfg >/dev/null; { echo 'PROJECT_NAME="مكتبة الفواتير"'; echo 'PROJECT_NUMBER=2.1'; echo 'PROJECT_BRIEF="حساب الفواتير والضريبة"'; echo OUTPUT_LANGUAGE=$l; echo INPUT=src; echo IMAGE_PATH=src; echo GENERATE_LATEX=NO; echo HTML_OUTPUT=$O/dox/$v-$t-$l; echo GENERATE_TREEVIEW=$([ $t = tree ] && echo YES || echo NO); echo DISABLE_INDEX=$([ $v$t = 1.9.8tree ] && echo YES || echo NO); echo HAVE_DOT=NO; echo SOURCE_BROWSER=YES; echo EXTRACT_ALL=YES; echo EXTRACT_PRIVATE=YES; echo QUIET=YES; echo USE_MDFILE_AS_MAINPAGE=src/main.md; echo 'FULL_PATH_NAMES=NO'; } >> d.cfg; $D d.cfg > log-$v 2>&1; grep -v 'has not been\|since release\|^$' log-$v | head -4; ls $O/dox/$v-$t-$l | wc -l; done; done; done
grep -o '<html[^>]*>' $O/dox/*/index.html
