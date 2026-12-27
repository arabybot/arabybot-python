O=$PWD/../out; mkdir -p $O; cd "$(dirname "$0")"; bash dead.sh > $O/sum.txt 2>&1; echo; true
