# A new Laravel application that follows the README
set -x
L=$([ "$VERSIONS" = 10 ] && echo 12 || echo 13); PKG=$PWD
composer create-project -q --prefer-dist --no-interaction "laravel/laravel:^$L.0" /tmp/app 2>&1 | tail -5; cd /tmp/app
composer config repositories.p "{\"type\":\"path\",\"url\":\"$PKG\",\"options\":{\"symlink\":false}}"
composer require --no-interaction --no-progress "arabybot/laravel-whatsapp:@dev" 2>&1 | grep -i 'arabybot\|error\|problem'
php artisan --version
cat >> .env <<'P'
ARABYBOT_SEND_KEY=abk_test
ARABYBOT_COUNTRY=EG
ARABYBOT_WEBHOOK_SECRET=whsec
P
mkdir -p app/Notifications app/Models tests/Feature
cat > app/Models/Order.php <<'P'
<?php
namespace App\Models;
class Order { public int $id = 7; public string $number = '1042'; }
P
python3 - "$PKG/README.md" <<'P'
import re,sys
r=open(sys.argv[1]).read()
b=re.findall(r'```php\n(.*?)```',r,re.S)
n=[x for x in b if 'class OrderShipped' in x][0]
open('app/Notifications/OrderShipped.php','w').write('<?php\nnamespace App\\Notifications;\nuse App\\Models\\Order;\n'+n)
route=[x for x in b if 'routeNotificationForWhatsApp' in x][0]
u=open('app/Models/User.php').read().rstrip()
u=u[:u.rindex('}')]+route+'}\n'
open('app/Models/User.php','w').write(u.replace("'password',","'password', 'phone',",1))
w=[x for x in b if 'arabybotWebhook' in x][0]
rule=[x for x in b if '$request->validate' in x][0].replace("use ArabyBot\\LaravelWhatsApp\\Rules\\ArabPhone;\n","").replace("$data['phone']; // +201001234567","return $data;")
listen=[x for x in b if 'Event::listen' in x][0].replace("use ArabyBot\\LaravelWhatsApp\\WebhookReceived;\n","").replace("ImportOrder::dispatch(","cache()->put('imported', ")
open('routes/web.php','a').write('''
use ArabyBot\\LaravelWhatsApp\\Rules\\ArabPhone; use ArabyBot\\LaravelWhatsApp\\WebhookReceived; use Illuminate\\Support\\Facades\\Event; use Illuminate\\Http\\Request; use App\\Models\\User; use App\\Models\\Order; use App\\Notifications\\OrderShipped;
'''+w+listen+'''
Route::get('/form', function (Request $request) {
'''+rule+'''
});
Route::post('/orders/1042/ship', function () { $user=(new User)->forceFill(['name'=>'سارة']); $user->phone='0100 123 4567'; Notification::sendNow($user, new OrderShipped(new Order)); return 'ok'; });
''')
open('routes/web.php','a').write('use Illuminate\\Support\\Facades\\Notification;\n')
t=[x for x in b if 'WhatsApp::fake()' in x][0].replace("use ArabyBot\\LaravelWhatsApp\\Facades\\WhatsApp;\n","")
open('tests/Feature/ReadmeTest.php','w').write('''<?php
namespace Tests\\Feature;
use ArabyBot\\LaravelWhatsApp\\Facades\\WhatsApp;
class ReadmeTest extends \\Tests\\TestCase {
'''+t+'''
public function test_the_form(): void {
  $this->getJson('/form?'.http_build_query(['country'=>'SA','phone'=>'٠١٠٠١٢٣٤٥٦٧','whatsapp'=>'0501234567']))->assertExactJson(['country'=>'SA','phone'=>'+201001234567','whatsapp'=>'+966501234567']);
}
public function test_the_webhook(): void {
  $b='{"event":"order.created","order":{"number":"1042"}}'; $t=(string) time();
  $this->call('POST','/hooks/orders',server:$this->transformHeadersToServerVars(['X-ArabyBot-Timestamp'=>$t,'X-ArabyBot-Signature'=>'sha256='.hash_hmac('sha256',"$t.$b",'whsec')]),content:$b)->assertNoContent();
  $this->assertSame(['number'=>'1042'], cache('imported'));
}
}
''')
P
for f in app/Notifications/*.php app/Models/*.php routes/web.php tests/Feature/*.php; do php -l $f; done
vendor/bin/phpunit; echo "APPTESTS $?"
php artisan route:list -v --path=hooks
# a real process, with the CSRF check on, cached configuration, routes and events
sed -i '/^Event::listen/,/^});/d; /return ..data;/!b' routes/web.php
php artisan config:cache; php artisan route:cache || true
php artisan serve --port 8123 > /tmp/serve.log 2>&1 & sleep 4
B='{"event":"order.created","order":{"number":"1042"}}'; T=$(date +%s); S=$(printf '%s' "$T.$B" | openssl dgst -sha256 -hmac whsec | sed 's/.* //')
curl -s -o /dev/null -w "signed webhook: %{http_code}\n" -X POST -H "X-ArabyBot-Timestamp: $T" -H "X-ArabyBot-Signature: sha256=$S" -d "$B" http://127.0.0.1:8123/hooks/orders
curl -s -o /dev/null -w "unsigned webhook: %{http_code}\n" -X POST -d "$B" http://127.0.0.1:8123/hooks/orders
curl -s -o /dev/null -w "ordinary form without a token: %{http_code}\n" -X POST http://127.0.0.1:8123/orders/1042/ship
curl -s "http://127.0.0.1:8123/form?country=SA&phone=0100%20123%204567"; echo
kill %1; true
