O=$PWD/../out; T=$PWD
export COMPOSER_NO_INTERACTION=1
con() { printf '%s\n' '<?php' 'use Illuminate\Support\Facades\Schedule;' "$1" > routes/console.php; }
lock() { php $T/lock.php "$PWD"; }
push() { php artisan tinker --execute="App\\Jobs\\Slow::dispatch($1);" > /dev/null 2>&1; }
clean() { pkill -9 -f artisan; sleep 1; php artisan schedule:clear-cache > /dev/null 2>&1; php artisan queue:clear --force > /dev/null 2>&1; php artisan queue:flush > /dev/null 2>&1; : > /tmp/slow.log; }
nx() { timeout 40 php artisan schedule:run 2>&1 | grep -v '^$' | head -1 | cut -c1-130 | sed 's/^/      next: /'; }
round() { composer create-project -q laravel/laravel /tmp/l$1 "$1.*" > $O/mk$1.txt 2>&1; cd /tmp/l$1; echo "#### $(php artisan --version)"
  mkdir -p app/Jobs; cp $T/Slow.php app/Jobs/Slow.php; php artisan migrate --force -q; : > /tmp/slow.log
  for m in "" "->runInBackground()"; do
    con "Schedule::command('queue:work --stop-when-empty')->everyMinute()->withoutOverlapping()$m;"
    push 20; ( php artisan schedule:run > /dev/null 2>&1 & ); sleep 5
    W=$(pgrep -f '^/usr/bin/php[0-9.]* artisan queue:work'); echo "   only the PHP worker killed, mode [$m], pid $W: $(ps -o comm= -p $W)"; kill -9 $W; sleep 3; echo "      $(lock)"; nx; clean
  done
  echo "   how it shows: schedule:list, while locked and after schedule:clear-cache"
  con "Schedule::command('queue:work --stop-when-empty')->everyMinute()->withoutOverlapping(10);"
  push 20; ( php artisan schedule:run > /dev/null 2>&1 & ); sleep 5; pkill -9 -f artisan; sleep 1; echo "      $(lock)"; php artisan schedule:list 2>&1 | grep -v '^$'; php artisan schedule:list -v 2>&1 | grep -v '^$'; nx
  php artisan schedule:clear-cache; echo "      $(lock)"; php artisan schedule:list 2>&1 | grep -v '^$'; nx; clean
  echo "   deploy commands: which of them opens the lock?"
  for c in "config:cache" "optimize" "optimize:clear" "cache:clear" "queue:restart"; do
    push 20; ( php artisan schedule:run > /dev/null 2>&1 & ); sleep 4; pkill -9 -f artisan; sleep 1; php artisan $c > /dev/null 2>&1; echo "      after $c: $(lock)"; php artisan optimize:clear > /dev/null 2>&1; clean; done
  echo "   the job that was cut off, --tries=3"
  push 3; ( php artisan queue:work --stop-when-empty --tries=3 > /dev/null 2>&1 & ); sleep 3; pkill -9 -f 'queue:work'; K=$(date +%s); sleep 80
  for i in 1 2 3; do timeout 30 php artisan queue:work --stop-when-empty --tries=3 > /tmp/w.txt 2>&1; echo "      $(( $(date +%s)-K ))s: $(grep -E 'DONE|FAIL|RUN' /tmp/w.txt | tr '\n' ' ' | cut -c1-200)"; sleep 8; done; echo "      log: $(tr '\n' ' ' < /tmp/slow.log)"; php artisan queue:failed 2>&1 | grep -v '^$' | head -3; clean
}
round 13 > $O/l13.txt 2>&1; round 12 > $O/l12.txt 2>&1
cat $O/l13.txt $O/l12.txt
true
