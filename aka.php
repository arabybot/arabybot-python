<?php
// one item set, one customer and one invoice in Arabic through Akaunting's own jobs
chdir('/var/www/html'); require 'vendor/autoload.php'; $app=require 'bootstrap/app.php'; $app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();
company(1)->makeCurrent(); app()->setLocale('ar-SA'); auth()->loginUsingId(1);
setting()->set('wizard.completed',1); setting()->set('company.address','١٥ شارع التحرير، الدقي'); setting()->set('company.city','الجيزة'); setting()->set('company.country','EG'); setting()->save();
try {
 $cur=App\Models\Setting\Currency::where('code','EGP')->first() ?: App\Models\Setting\Currency::create(['company_id'=>1,'name'=>'جنيه مصري','code'=>'EGP','rate'=>1,'precision'=>2,'symbol'=>'ج.م','symbol_first'=>0,'decimal_mark'=>'.','thousands_separator'=>',','enabled'=>1]);
 setting()->set('default.currency','EGP'); setting()->save();
 $tax=App\Models\Setting\Tax::create(['company_id'=>1,'name'=>'ضريبة القيمة المضافة','rate'=>14,'type'=>'normal','enabled'=>1]);
 $c=dispatch_sync(new App\Jobs\Common\CreateContact(['company_id'=>1,'type'=>'customer','name'=>'مكتبة الأمل','email'=>'amal@example.com','currency_code'=>'EGP','address'=>'٨ شارع سعد زغلول','city'=>'الإسكندرية','country'=>'EG','enabled'=>1]));
 $items=[]; foreach ([['ورق تصوير A4 - رزمة 500 ورقة',240,10],['أقلام جاف زرقاء - علبة 50 قلم',175,4],['ملف بلاستيك A4',12.5,60]] as $p) $items[]=['item_id'=>null,'name'=>$p[0],'description'=>'','quantity'=>$p[2],'price'=>$p[1],'currency'=>'EGP','tax_ids'=>[$tax->id],'discount'=>0];
 $cat=App\Models\Setting\Category::where('type','income')->first();
 $d=dispatch_sync(new App\Jobs\Document\CreateDocument(['company_id'=>1,'type'=>'invoice','document_number'=>'INV-0001','order_number'=>'','status'=>'sent','issued_at'=>'2026-12-29 12:00:00','due_at'=>'2026-12-30 12:00:00','amount'=>0,'currency_code'=>'EGP','currency_rate'=>1,'category_id'=>$cat->id,'contact_id'=>$c->id,'contact_name'=>$c->name,'contact_email'=>$c->email,'contact_tax_number'=>'','contact_phone'=>'','contact_address'=>$c->address,'contact_city'=>$c->city,'contact_country'=>'EG','items'=>$items,'recurring_frequency'=>'no']));
 echo 'invoice ',$d->id,' ',$d->amount,"\n";
} catch (Throwable $e) { echo get_class($e),': ',$e->getMessage(),' ',$e->getFile(),':',$e->getLine(),"\n"; }
