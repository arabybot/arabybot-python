set -u
cd /w/src; ruby -v; export LC_ALL=C.UTF-8
for d in fluent-plugin-domain-expiry fastlane-plugin-app_links; do ( cd $d && find . -name '*.rb' | xargs -n1 ruby -wc 2>&1 | grep -v 'Syntax OK'; gem build *.gemspec 2>&1 | grep -E 'WARN|ERR|File' ); done
gem install -N test-unit rspec >/dev/null 2>&1
gem install -N fluentd -v "$1" 2>&1 | grep -E 'ERR|^Success' | tail -2; gem install -N fluent-plugin-domain-expiry/fluent-plugin-domain-expiry-1.0.0.gem 2>&1 | tail -1
echo "== fluentd $(fluentd --version)"; ( cd fluent-plugin-domain-expiry && timeout -s KILL 100 ruby -Ilib test/test_in_domain_expiry.rb 2>&1 | grep -vE "^$|^Loaded|^Started|will be frozen|^E, |^.from" | tail -60 )
echo "== live"; printf '<source>\n  @type domain_expiry\n  domains arabyhost.com,https://arabybot.com/x,www.bbc.co.uk,google.com.eg,example.org,surely-nobody-has-this-name-4821.com\n</source>\n<match domain.expiry>\n  @type stdout\n</match>\n' > /tmp/f.conf; timeout 25 fluentd -c /tmp/f.conf 2>&1 | grep -E 'domain.expiry:|error|warn' | head -12
gem install -N fastlane -v "$2" 2>&1 | grep -E 'ERR|^Success' | tail -2; gem install -N fastlane-plugin-app_links/fastlane-plugin-app_links-1.0.0.gem 2>&1 | tail -1
echo "== fastlane $2"; ( cd fastlane-plugin-app_links && timeout -s KILL 150 rspec -Ilib spec 2>&1 | tail -60 )
echo "== live"; ( mkdir -p /tmp/p/fastlane && cd /tmp/p && printf "gem 'fastlane'\ngem 'fastlane-plugin-app_links'\n" > fastlane/Pluginfile; printf "lane :live do\n  require 'fastlane/plugin/app_links'\n  check_app_links(domains: ['open.spotify.com', 'arabyhost.com'], package_name: 'com.spotify.music', fingerprints: ['65:05:B1:81:93:33:44:F9:38:93:D5:86:E3:99:B9:46:16:18:3F:04:34:9C:B5:72:A9:E8:1A:33:35:E2:8F:FD'], app_ids: ['2FNC3A47ZF.com.spotify.client'], fail_on_error: false)\nend\n" > /tmp/p/live.rb; ruby -e "require 'fastlane'; require 'fastlane/plugin/app_links'; Fastlane::FastFile.new('/tmp/p/live.rb').runner.execute(:live)" 2>&1 | tail -12 )
