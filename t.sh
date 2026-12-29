mkdir -p ../out ../old; W=$PWD; cp -r $W/. ../old/
( timeout -s KILL 330 docker run -v $W:/w ruby:3.4 bash /w/in.sh '>= 1.20' '>= 2.243' > ../a.txt 2>&1 ) &
( cd ../old && timeout -s KILL 330 docker run -v $PWD:/w ruby:3.2 bash /w/in.sh '1.16.9' '2.242.0' > ../b.txt 2>&1 ) &
wait
echo "##### ruby 3.4"; cat ../a.txt; echo "##### ruby 3.2"; cat ../b.txt
true
