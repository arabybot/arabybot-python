export O=$PWD/../out; mkdir -p $O/s
for v in 3.8.4 3.10.0 '' ; do docker run --rm -v $PWD/w:/w -v $O:/o python:3.12-slim sh -c "pip install -q matplotlib${v:+==$v} 2>&1 | grep -i error; python /w/a.py 2>&1 | tail -4" 2>&1 | grep -vE 'Pull|Download|layer|Digest|Status|Unable to find'; done; ls $O/s; true
