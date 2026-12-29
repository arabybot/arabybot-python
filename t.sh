O=$PWD/../out; T=$PWD
php -v | head -1; composer --version 2>/dev/null | head -1
export COMPOSER_NO_INTERACTION=1
mk() { composer create-project -q laravel/laravel /tmp/l$1 "$1.*" > $O/mk$1.txt 2>&1; cd /tmp/l$1; php artisan --version
  mkdir -p app/Jobs; cp $T/Slow.php app/Jobs/Slow.php; grep -E '^(QUEUE|CACHE|DB_CONN)' .env; php artisan migrate --force -q; }
con() { printf '%s\n' '<?php' 'use Illuminate\Support\Facades\Schedule;' "$1" > routes/console.php; }
lock() { php $T/lock.php "$PWD"; }
push() { php artisan tinker --execute="App\\Jobs\\Slow::dispatch($1);" > /dev/null 2>&1; }
tree() { pgrep -f "$PWD|artisan" -a | cut -c1-110 | sed 's/^/      /'; }
clean() { pkill -9 -f artisan; sleep 1; php artisan schedule:clear-cache > /dev/null 2>&1; php artisan cache:clear > /dev/null 2>&1; php artisan queue:clear --force > /dev/null 2>&1; php artisan queue:flush > /dev/null 2>&1; rm_log; }
rm_log() { : > /tmp/slow.log; }
kills() { # name, what
  case "$1" in
    worker9) pkill -9 -f 'queue:work';;
    all9) pkill -9 -f artisan;;
    all15) pkill -15 -f artisan;;
    parent9) pkill -9 -f 'schedule:run';;
  esac; }
case1() { # label, how
  push 20; ( php artisan schedule:run > $O/run1.txt 2>&1 & ); sleep 6
  echo "   [$1/$2] started: $(tr '\n' ' ' < /tmp/slow.log)"; [ "$2" = all9 ] && tree
  kills $2; sleep 2; echo "      left running: $(pgrep -fc 'artisan')  $(lock)"
  timeout 40 php artisan schedule:run 2>&1 | grep -v '^$' | cut -c1-150 | sed 's/^/      next minute: /'
  clean; }
round() { mk $1; echo "#### Laravel $1, $(grep -A3 '"name": "laravel/framework"' composer.lock | grep version | tr -d ' ",')"
  grep -n 'function withoutOverlapping' -A14 vendor/laravel/framework/src/Illuminate/Console/Scheduling/ManagesAttributes.php vendor/laravel/framework/src/Illuminate/Console/Scheduling/Event.php | cut -d- -f2- | head -24 > $O/src$1.txt
  grep -rn 'SIGTERM\|pcntl_signal\|trap(' vendor/laravel/framework/src/Illuminate/Console/Scheduling/ > $O/sig$1.txt
  con "Schedule::command('queue:work --stop-when-empty')->everyMinute()->withoutOverlapping();"
  for k in worker9 all9 parent9 all15; do case1 plain $k; done
  con "Schedule::command('queue:work --stop-when-empty')->everyMinute()->withoutOverlapping()->runInBackground();"
  for k in worker9 all9; do case1 background $k; done
  echo "   -- withoutOverlapping(1), all killed, then every 15 seconds"
  con "Schedule::command('queue:work --stop-when-empty')->everyMinute()->withoutOverlapping(1);"
  push 20; ( php artisan schedule:run > /dev/null 2>&1 & ); sleep 6; pkill -9 -f artisan; K=$(date +%s); sleep 1; lock
  for i in 1 2 3 4 5 6; do R=$(timeout 60 php artisan schedule:run 2>&1 | grep -v '^$' | head -1 | cut -c1-120); echo "      $(( $(date +%s)-K ))s: $R"; sleep 14; done
  echo "      jobs log: $(tr '\n' ' ' < /tmp/slow.log)"; clean
  echo "   -- job that lives longer than the lock (lock 1 minute, job 100 s): do two run?"
  push 100; push 5; ( php artisan schedule:run > /dev/null 2>&1 & ); sleep 75; ( php artisan schedule:run > /dev/null 2>&1 & ); sleep 8; echo "      workers running: $(pgrep -fc 'queue:work')"; tree; echo "      jobs log: $(tr '\n' ' ' < /tmp/slow.log)"; clean
  echo "   -- flock from cron, no scheduler"
  W="flock -n $PWD/storage/queue.lock php artisan queue:work --stop-when-empty --max-time=50"
  push 20; ( $W > /dev/null 2>&1 & ); sleep 5; $W; echo "      second copy while the first runs: exit $?"; pkill -9 -f 'queue:work'; sleep 1; push 1; timeout 30 $W | grep -v '^$' | cut -c1-120 | sed 's/^/      after kill -9: /'; echo "      exit $?"; echo "      jobs log: $(tr '\n' ' ' < /tmp/slow.log)"; clean
  echo "   -- the job that was cut off: when does it come back? (retry_after)"
  grep -n "retry_after" config/queue.php | head -2; push 3; ( php artisan queue:work --stop-when-empty > /dev/null 2>&1 & ); sleep 3; pkill -9 -f 'queue:work'; K=$(date +%s)
  for i in 1 2 3 4 5 6 7 8; do timeout 30 php artisan queue:work --stop-when-empty > /tmp/w.txt 2>&1; echo "      $(( $(date +%s)-K ))s: $(grep -v '^$' /tmp/w.txt | tail -1 | cut -c1-120)"; sleep 14; done; php artisan queue:failed 2>&1 | grep -v '^$' | head -4; clean
}
round 13 > $O/l13.txt 2>&1; round 12 > $O/l12.txt 2>&1
cat $O/l13.txt $O/l12.txt
true
