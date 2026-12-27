export O=$PWD/../out; mkdir -p $O/s
docker run --rm -v $PWD/w:/w -v $O:/o python:3.13-slim sh -c "cp -r /w /tmp/w; pip install -q '/tmp/w[hijri]' arabic-reshaper python-bidi babel 2>&1 | grep -i error; python /w/a.py 2>&1 | tail -60" 2>&1 | grep -vE 'Pull|Download|layer|Digest|Status|Unable to find'; ls $O/s; true
