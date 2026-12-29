# in.sh <fluentd version> <fastlane version>: runs inside a clean ruby container
set -u
cd /w/src; ruby -v; export BUNDLE_SILENCE_ROOT_WARNING=1
for d in arabybot fluent-plugin-arabybot fastlane-plugin-arabybot; do ( cd $d && find . -name '*.rb' | xargs -n1 ruby -wc 2>&1 | grep -v 'Syntax OK'; gem build *.gemspec 2>&1 | grep -E 'WARN|ERR|File' ); done
gem install -N test-unit rspec >/dev/null 2>&1; gem install -N arabybot/arabybot-1.0.0.gem 2>&1 | tail -1
echo "== client"; ( cd arabybot && timeout -s KILL 100 ruby -w -Ilib test/test_arabybot.rb 2>&1 | grep -vE '^$|^Loaded|^Started' | tail -40 )
gem install -N fluentd -v "$1" 2>&1 | grep -E 'ERR|^Success' | tail -2; gem install -N fluent-plugin-arabybot/fluent-plugin-arabybot-1.0.0.gem 2>&1 | tail -1
echo "== fluentd $(fluentd --version)"; ( cd fluent-plugin-arabybot && timeout -s KILL 100 ruby -Ilib test/test_out_arabybot.rb 2>&1 | grep -vE "^$|^Loaded|^Started|will be frozen|^E, |^.from" | tail -60 )
gem install -N fastlane -v "$2" 2>&1 | grep -E 'ERR|^Success' | tail -2; gem install -N fastlane-plugin-arabybot/fastlane-plugin-arabybot-1.0.0.gem 2>&1 | tail -1
echo "== fastlane $2"; ( cd fastlane-plugin-arabybot && timeout -s KILL 150 rspec -Ilib spec 2>&1 | tail -60 )
