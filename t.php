<?php
// The module inside a real Dolibarr: invoices, quotes, orders, shipments, reminders. The service is a stand-in: nothing is sent.
if (!defined('NOSESSION')) define('NOSESSION','1');
$_SERVER['REQUEST_URI']='/'; $_SERVER['SCRIPT_NAME']='t.php';
require '/var/www/html/master.inc.php';
foreach (array('core/lib/admin.lib.php','core/lib/files.lib.php','core/lib/pdf.lib.php','user/class/user.class.php','societe/class/societe.class.php','contact/class/contact.class.php','product/class/product.class.php','compta/facture/class/facture.class.php','compta/paiement/class/paiement.class.php','comm/propal/class/propal.class.php','commande/class/commande.class.php','expedition/class/expedition.class.php','core/class/hookmanager.class.php','core/class/html.form.class.php') as $f) require_once DOL_DOCUMENT_ROOT.'/'.$f;
error_reporting(E_ALL & ~E_DEPRECATED); set_error_handler(function($n,$m,$f,$l){ if (!(error_reporting() & $n)) return false; if (strpos($f,'arabybot')!==false) { global $php; $php[]=basename($f).":$l $m"; } return true; });
$php=array(); $bad=0; $n=0;
function is($w,$a,$b){ global $bad,$n; $n++; if ($a!==$b) { $bad++; echo 'FAIL ',$w,"\n  wanted ",json_encode($a,JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES),"\n  got    ",json_encode($b,JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES),"\n"; } else echo "ok   $w\n"; }
function c($k,$v){ global $db,$conf; dolibarr_set_const($db,$k,$v,'chaine',0,'',1); }
echo 'Dolibarr ',DOL_VERSION,' PHP ',PHP_VERSION,"\n";
c('MAIN_LANG_DEFAULT','fr_FR'); c('MAIN_INFO_SOCIETE_NOM','Atlas Bureau'); c('MAIN_MONNAIE','MAD'); c('MAIN_INFO_SOCIETE_COUNTRY','12:MA:Maroc'); c('MAIN_MULTILANGS','1');
foreach (array('modSociete','modFacture','modPropale','modCommande','modExpedition','modProduct','modBanque','modAgenda','modCron','modArabyBotWhatsApp') as $m) { $r=activateModule($m); if (!empty($r['errors'])) echo $m,' ',json_encode($r['errors']),"\n"; }
$conf->setValues($db); $conf->currency='MAD'; $user=new User($db); $user->fetch(1); $user->admin=1; if (method_exists($user,'loadRights')) $user->loadRights(); else $user->getrights(); $mysoc=new Societe($db); $mysoc->setMysoc($conf); $langs->setDefaultLang('fr_FR'); $langs->loadLangs(array('main','bills'));
$hookmanager=new HookManager($db);
$dolibarr_main_url_root='https://erp.example.com';
is('module on',true,isModEnabled('arabybotwhatsapp'));
$q=$db->query("SELECT count(*) c FROM ".MAIN_DB_PREFIX."cronjob WHERE methodename='doScheduledJob' AND classesname LIKE '%arabybotmessage%'"); is('one scheduled job','1',(string)$db->fetch_object($q)->c);
dol_include_once('/arabybotwhatsapp/class/arabybotmessage.class.php');
c('ARABYBOTWHATSAPP_API_KEY','abk_trial'); $q=$db->query("SELECT value FROM ".MAIN_DB_PREFIX."const WHERE name='ARABYBOTWHATSAPP_API_KEY'"); $raw=$db->fetch_object($q)->value; echo 'key in the database: ',substr($raw,0,12),"...\n"; $conf->setValues($db); is('key read back','abk_trial',getDolGlobalString('ARABYBOTWHATSAPP_API_KEY'));
$sent=array(); $answer=array(200,array('success'=>true,'id'=>71));
ArabyBotApi::$transport=function($m,$p,$b,$k) use (&$sent,&$answer){ $sent[]=$b; return array($answer[0],json_encode($answer[1])); };
function tpl($c,$f,$n=null){ return array('names'=>$n,'count'=>$c,'file'=>$f); }
$rules=array(); foreach (ArabyBotEvents::ALL as $e=>$a) { $rules[$e]=array('on'=>true,'fields'=>$a['fields'],'templates'=>array()); foreach (array('ar','fr','en') as $s) { $rules[$e][$s]="dolibarr_$e|$s"; $rules[$e]['templates']["dolibarr_$e|$s"]=tpl(count($a['fields']),$a['file']); } }
$on=$rules; foreach ($on as $e=>$x) $on[$e]['on']=false; c('ARABYBOTWHATSAPP_RULES',json_encode($on)); c('ARABYBOTWHATSAPP_HOURS','0-24'); $conf->setValues($db);
function soc($n,$t,$cc,$l){ global $db,$user; $s=new Societe($db); $s->name=$n; $s->client=1; $s->code_client=-1; $s->phone=$t; $s->country_id=$cc; $s->default_lang=$l; $r=$s->create($user); if ($r<0) echo 'soc ',$s->error,json_encode($s->errors),"\n"; $s->fetch($r); return $s; }
$ma=soc('Papeterie Atlas','0661-23 45 67',12,'fr_FR'); $eg=soc('مكتبة الأمل & أولاده','01001234567',0,'ar_EG'); $no=soc('Sans Numero','',12,'fr_FR');
$q=$db->query("SELECT rowid FROM ".MAIN_DB_PREFIX."c_country WHERE code='EG'"); $eg->country_id=$db->fetch_object($q)->rowid; $eg->update($eg->id,$user); $eg->fetch($eg->id);
$pr=new Product($db); $pr->ref='P1'; $pr->label='Ramette A4'; $pr->price=50; $pr->price_base_type='HT'; $pr->tva_tx=20; $pr->status=1; $pr->status_buy=1; $pr->type=0; $pid=$pr->create($user); if ($pid<0) echo 'product ',$pr->error,"\n";
function inv($s,$days,$type=0){ global $db,$user,$pid; $f=new Facture($db); $f->socid=$s->id; $f->type=$type; $f->date=dol_now()+min(0,$days-1)*86400; $f->cond_reglement_id=1; $f->mode_reglement_id=4; $f->date_lim_reglement=dol_now()+$days*86400; $r=$f->create($user); if ($r<0) echo 'inv ',$f->error,json_encode($f->errors),"\n"; $f->addline('Ramette A4',50,20,20,0,0,$pid); $f->fetch($f->id); $r=$f->validate($user); if ($r<0) echo 'validate ',$f->error,"\n"; $f->fetch($f->id); $f->date_lim_reglement=dol_now()+$days*86400; $db->query("UPDATE ".MAIN_DB_PREFIX."facture SET date_lim_reglement='".$db->idate($f->date_lim_reglement)."' WHERE rowid=".((int)$f->id)); return $f; }
function rows(){ global $db; $o=array(); $q=$db->query("SELECT event,status,note,object_ref,attempts FROM ".MAIN_DB_PREFIX."arabybotwhatsapp_message ORDER BY rowid"); while ($x=$db->fetch_object($q)) $o[]=$x; return $o; }
function lastrow(){ $r=rows(); return end($r); }
$old=inv($ma,20); is('turned off: nothing in the queue',0,count(rows()));
c('ARABYBOTWHATSAPP_RULES',json_encode($rules)); $conf->setValues($db);
$m=new ArabyBotMessage($db);
// 1. new invoice, French, with its PDF
$f=inv($ma,20); is('queued at validation',array('invoice_new','waiting'),array(lastrow()->event,lastrow()->status)); is('nothing left before the page ends',0,count($sent));
$f->generateDocument('sponge',$langs); $h=new HookManager($db); $h->initHooks(array('main')); $p=array(); $o=null; $a=''; $h->executeHooks('printCommonFooter',$p,$o,$a);
is('sent at the end of the page',1,count($sent)); $b=$sent[0]; is('to',"212661234567",$b['to']); is('template','dolibarr_invoice_new fr',$b['template'].' '.$b['language']); echo json_encode($b['variables'],JSON_UNESCAPED_UNICODE),"\n";
is('values',array('Papeterie Atlas',$f->ref),array($b['variables'][0],$b['variables'][1])); is('amount in dirhams',1,preg_match('/^1[ .,]?200[.,]00 MAD$/u',$b['variables'][2])); is('due',dol_print_date(dol_now()+20*86400,'%d/%m/%Y'),$b['variables'][3]);
echo json_encode($b['header'],JSON_UNESCAPED_SLASHES),"\n"; is('file',1,preg_match('~^https://erp\.example\.com/document\.php\?hashp=\w{12,}$~',$b['header']['link'])); is('file name',$f->ref.'.pdf',$b['header']['filename']); is('row',array('sent',$f->ref),array(lastrow()->status,lastrow()->object_ref));
$hash=preg_replace('/.*hashp=/','',$b['header']['link']); file_put_contents('/tmp/hash',$hash); 
$q=$db->query("SELECT label,elementtype,fk_element FROM ".MAIN_DB_PREFIX."actioncomm WHERE code='AC_ARABYBOT' ORDER BY id DESC LIMIT 1"); $x=$q?$db->fetch_object($q):null; is('in the invoice\'s events',array('facture',(string)$f->id),array($x?$x->elementtype:'',$x?(string)$x->fk_element:'')); echo $x?$x->label:'-',"\n";
$h->executeHooks('printCommonFooter',$p,$o,$a); is('not twice',1,count($sent)); is('added again: no',0,$m->add('invoice_new',$f->id));
// 2. Arabic customer, name with an ampersand, no PDF yet
$e=inv($eg,5); $m->run(); $b=end($sent); is('Arabic','dolibarr_invoice_new ar',$b['template'].' '.$b['language']); is('name','مكتبة الأمل & أولاده',$b['variables'][0]); is('Egypt','201001234567',$b['to']); is('PDF made on the spot',true,!empty($b['header']['link'])); $e->fetch($e->id); is('PDF exists',true,is_readable(DOL_DATA_ROOT.'/'.$e->last_main_doc));
// 3. no number
$z=inv($no,5); $k=count($sent); $m->run(); is('no number',array($k,'failed','The customer has no valid phone number.'),array(count($sent),lastrow()->status,lastrow()->note));
// 4. credit note
$cn=inv($ma,5,2); $k=count($sent); $m->run(); is('credit note',array($k,'skipped'),array(count($sent),lastrow()->status));
// 5. paid
$pay=new Paiement($db); $pay->datepaye=dol_now(); $pay->amounts=array($f->id=>1200); $pay->paiementid=4; $r=$pay->create($user,1); echo "payment $r ",$pay->error,"\n"; $f->fetch($f->id); if ((int)$f->paye!==1) $f->setPaid($user); $m->run(); $b=end($sent); is('paid','dolibarr_invoice_paid fr',$b['template'].' '.$b['language']); is('no file with it',false,isset($b['header']));
// 6. reminders: due in 2 days (made earlier), 3 days late, 12 days late, 40 days late
$k=count(rows()); $soon=inv($ma,2); $late=inv($ma,-4); $later=inv($eg,-12); $old2=inv($ma,-40); $m->run(); $db->query("UPDATE ".MAIN_DB_PREFIX."facture SET date_valid='2026-01-01' WHERE rowid IN (".$soon->id.",".$late->id.")"); $k=count($sent); $m->doScheduledJob(); $new=array_slice($sent,$k); is('two reminders and one more',array('dolibarr_invoice_overdue ar','dolibarr_invoice_overdue fr','dolibarr_invoice_reminder fr'),(function($a){ $o=array_map(function($b){ return $b['template'].' '.$b['language']; },$a); sort($o); return $o; })($new)); echo $m->output,"\n"; foreach ($new as $b) echo $b['reference'],' ',json_encode($b['variables'],JSON_UNESCAPED_UNICODE),"\n";
$k=count($sent); $m->doScheduledJob(); is('the job again: nothing new',$k,count($sent));
// 7. part payment, then the reminder says what is left
$part=inv($ma,2); $m->run(); $db->query("UPDATE ".MAIN_DB_PREFIX."facture SET date_valid='2026-01-01' WHERE rowid=".$part->id); $pay=new Paiement($db); $pay->datepaye=dol_now(); $pay->amounts=array($part->id=>500); $pay->paiementid=4; $pay->create($user,1); $m->doScheduledJob(); $b=end($sent); is('what is left',1,preg_match('/^700[.,]00 MAD$/u',$b['variables'][2]));
// 8. quote, order, shipment
$pp=new Propal($db); $pp->socid=$ma->id; $pp->date=$pp->datep=dol_now(); $pp->duree_validite=15; $pp->cond_reglement_id=1; $pp->mode_reglement_id=4; $r=$pp->create($user); $pp->fetch($r); $pp->addline('Ramette A4',50,20,20); $pp->fetch($r); $r=$pp->valid($user); if ($r<=0) echo 'propal ',$pp->error,"\n"; $m->run(); $b=end($sent); is('quote','dolibarr_proposal_new fr',$b['template'].' '.$b['language']); is('valid until',dol_print_date(dol_now()+15*86400,'%d/%m/%Y'),$b['variables'][3]); is('quote file',true,!empty($b['header']['link']));
$cc=new Commande($db); $cc->socid=$ma->id; $cc->date=$cc->date_commande=dol_now(); $cc->cond_reglement_id=1; $cc->mode_reglement_id=4; $r=$cc->create($user); $cc->fetch($r); $cc->addline('Ramette A4',50,20,20,0,0,$pid); $cc->fetch($r); $r=$cc->valid($user); if ($r<=0) echo 'order ',$cc->error,"\n"; $m->run(); $b=end($sent); is('order','dolibarr_order_new fr',$b['template'].' '.$b['language']); is('order file',true,!empty($b['header']['link']));
$cc->fetch($cc->id); $cc->fetch_lines(); $ex=new Expedition($db); $ex->socid=$ma->id; $ex->origin='commande'; $ex->origin_id=$cc->id; $ex->origin_type='commande'; $ex->tracking_number='1Z999AA1'; $q=$db->query("SELECT rowid,libelle FROM ".MAIN_DB_PREFIX."c_shipment_mode WHERE code='UPS'"); $sm=$db->fetch_object($q); $ex->shipping_method_id=$sm->rowid; $ex->date_delivery=dol_now(); $ex->weight=1; $ex->weight_units=0; $ex->sizeW=$ex->sizeH=$ex->sizeS=1; $ex->size_units=0; $ex->addline(0,$cc->lines[0]->id,20); $r=$ex->create($user); if ($r<=0) echo 'shipment ',$ex->error,json_encode($ex->errors),"\n"; else { $ex->fetch($r); $r=$ex->valid($user); if ($r<=0) echo 'ship valid ',$ex->error,json_encode($ex->errors),"\n"; $m->run(); $b=end($sent); is('shipment','dolibarr_shipment_new fr',$b['template'].' '.$b['language']); is('tracking','1Z999AA1',$b['variables'][3]); echo json_encode($b['variables']),"\n"; }
// 9. the service is away, then back
$answer=array(503,array('success'=>false,'message_en'=>'Try again')); $w=inv($ma,30); $m->run(); is('waits',array('waiting','1'),array(lastrow()->status,(string)lastrow()->attempts)); $db->query("UPDATE ".MAIN_DB_PREFIX."arabybotwhatsapp_message SET send_after='2026-01-01' WHERE status='waiting'"); $answer=array(200,array('success'=>true,'id'=>72)); $m->run(); is('then goes','sent',lastrow()->status);
$answer=array(202,array('success'=>false)); $w=inv($ma,30); $m->run(); is('may have arrived: not sent again','unknown',lastrow()->status); $answer=array(422,array('success'=>false,'error_code'=>'BAD_PHONE','message_en'=>'The number is wrong.')); $w=inv($ma,30); $m->run(); is('refused',array('failed','The number is wrong.'),array(lastrow()->status,lastrow()->note));
$answer=array(402,array('success'=>false,'error_code'=>'MONTHLY_LIMIT')); $w1=inv($ma,30); $w2=inv($ma,30); $k=count($sent); $m->run(); is('limit reached: stops at the first',1,count($sent)-$k); $db->query("DELETE FROM ".MAIN_DB_PREFIX."arabybotwhatsapp_message WHERE status='waiting'"); $answer=array(200,array('success'=>true,'id'=>73));
// 10. hours
c('ARABYBOTWHATSAPP_HOURS',(date('G')<12?'22-23':'1-2')); $conf->setValues($db); $w=inv($ma,30); $k=count($sent); $m->run(); is('outside the hours',array($k,'waiting'),array(count($sent),lastrow()->status)); $m->add('invoice_new',$w->id,'hand-1',1); $m->run(); is('by hand goes at any hour',$k+1,count($sent)); c('ARABYBOTWHATSAPP_HOURS','0-24'); $db->query("DELETE FROM ".MAIN_DB_PREFIX."arabybotwhatsapp_message WHERE status='waiting'");
// 11. consent
require_once DOL_DOCUMENT_ROOT.'/core/class/extrafields.class.php'; $xf=new ExtraFields($db); $xf->addExtraField('whatsapp_ok','WhatsApp','boolean',1,'','societe'); c('ARABYBOTWHATSAPP_CONSENT','whatsapp_ok'); $conf->setValues($db); $w=inv($ma,30); $k=count($sent); $m->run(); is('did not agree',array($k,'skipped'),array(count($sent),lastrow()->status)); $ma->array_options['options_whatsapp_ok']=1; $r=$ma->insertExtraFields(); $w=inv($ma,30); $m->run(); is('agreed',$k+1,count($sent)); c('ARABYBOTWHATSAPP_CONSENT','');
// 12. address without https
$dolibarr_main_url_root='http://localhost/dolibarr'; $conf->setValues($db); $w=inv($ma,30); $m->run(); is('says why','failed',lastrow()->status); echo lastrow()->note,"\n"; $dolibarr_main_url_root='https://erp.example.com';
// 13. a contact for billing, with a mobile
$ct=new Contact($db); $ct->socid=$ma->id; $ct->lastname='Alaoui'; $ct->firstname='Sara'; $ct->phone_mobile='0677 88 99 00'; $ct->country_id=12; $ct->statut=1; $cid=$ct->create($user); if ($cid<0) echo 'contact ',$ct->error,"\n"; $w=inv($ma,30); $w->add_contact($cid,'BILLING','external'); $m->run(); $b=end($sent); is('the billing contact\'s mobile','212677889900',$b['to']);
unActivateModule('modArabyBotWhatsApp'); $q=$db->query("SELECT count(*) c FROM ".MAIN_DB_PREFIX."cronjob WHERE classesname LIKE '%arabybotmessage%'"); is('turned off: no job left','0',(string)$db->fetch_object($q)->c); $r=activateModule('modArabyBotWhatsApp'); is('turned on again',true,empty($r['errors']));
is('no PHP warnings',array(),array_values(array_unique($php))); echo $bad?"$bad of $n FAILED\n":"ALL $n PASSED\n";
