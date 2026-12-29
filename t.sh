mkdir -p ../out; W=$PWD
( timeout 420 docker run -v $W:/w ruby:3.4 bash /w/in.sh '>= 1.20' '>= 2.243' > a.txt 2>&1 ) &
mkdir -p ../old; cp -r $W/. ../old/; ( cd ../old && timeout 420 docker run -v $PWD:/w ruby:2.7 bash /w/in.sh '1.16.9' '2.225.0' > b.txt 2>&1 ) &
wait
echo "##### ruby 3.4"; cat a.txt; echo "##### ruby 2.7"; cat ../old/b.txt
true
