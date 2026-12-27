export O=$PWD/../out; mkdir -p $O/s
for v in 3.8.4 3.9.4 3.10.8 ''; do docker run --rm -v $PWD/w:/w -v $O:/o python:3.12-slim sh -c "pip install -q matplotlib${v:+==$v} arabic-reshaper python-bidi 2>&1 | grep -i error; python /w/old.py 2>&1 | tail -3; [ -z '$v' ] && cd /w && python /w/new.py 2>&1 | tail -12" 2>&1 | grep -vE 'Pull|Download|layer|Digest|Status|Unable to find'; done
docker run --rm python:3.10-slim sh -c "pip install -q matplotlib 2>&1 | grep -i error; python -c 'import matplotlib,sys; print(\"python\",sys.version.split()[0],\"gets\",matplotlib.__version__)'" 2>&1 | tail -1
for i in ubuntu:24.04 ubuntu:26.04 debian:13; do docker run --rm $i sh -c "apt-get update >/dev/null 2>&1; echo $i; apt-cache policy python3-matplotlib | grep Candidate" 2>&1 | tail -2; done; true
