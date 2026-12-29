<?php
// Documents in Arabic, French and mixed, through the stock templates and through ours
if (!defined('NOSESSION')) define('NOSESSION','1');
$_SERVER['REQUEST_URI']='/'; $_SERVER['SCRIPT_NAME']='t.php';
require '/var/www/html/master.inc.php';
foreach (array('core/lib/admin.lib.php','core/lib/files.lib.php','user/class/user.class.php','societe/class/societe.class.php','product/class/product.class.php','compta/facture/class/facture.class.php','comm/propal/class/propal.class.php','commande/class/commande.class.php','compta/paiement/class/paiement.class.php') as $x) require_once DOL_DOCUMENT_ROOT.'/'.$x;
error_reporting(E_ALL & ~E_DEPRECATED); set_error_handler(function($n,$m,$f,$l){ if (!(error_reporting() & $n)) return false; static $s=array(); $k=basename($f).":$l $m"; if (isset($s[$k])||(strpos($f,'arabicdocs')===false && strpos($m,'rabic')===false)) return true; $s[$k]=1; echo "PHP $k\n"; return true; });
function c($k,$v){ global $db; dolibarr_set_const($db,$k,$v,'chaine',0,'',1); }
c('MAIN_LANG_DEFAULT','ar_EG'); c('MAIN_INFO_SOCIETE_NOM','شركة النيل للأدوات المكتبية'); c('MAIN_INFO_SOCIETE_ADDRESS','١٥ شارع التحرير، الدقي'); c('MAIN_INFO_SOCIETE_TOWN','الجيزة'); c('MAIN_MONNAIE','EGP'); c('MAIN_INFO_SOCIETE_TEL','02 3333 4444'); c('MAIN_INFO_SOCIETE_MAIL','info@example.com'); c('MAIN_INFO_TVAINTRA','123-456-789'); c('MAIN_INFO_SOCIETE_LOGO','logo.png'); c('MAIN_INFO_SOCIETE_LOGO_SMALL','logo_small.png'); dol_mkdir('/var/www/documents/mycompany/logos/thumbs'); copy('/tmp/logo.png','/var/www/documents/mycompany/logos/thumbs/logo_small.png'); require_once DOL_DOCUMENT_ROOT.'/core/class/html.form.class.php';
dol_mkdir('/var/www/documents/mycompany/logos'); copy('/tmp/logo.png','/var/www/documents/mycompany/logos/logo.png');
foreach (array('modFacture','modPropale','modCommande','modProduct','modSociete','modBanque') as $m) { $r=activateModule($m); if (!empty($r['errors'])) echo $m,' ',json_encode($r['errors']),"\n"; }
$conf->setValues($db); $conf->currency='EGP';
$user=new User($db); $user->fetch(1); $user->loadRights(); $mysoc=new Societe($db); $mysoc->setMysoc($conf);
$langs->setDefaultLang('ar_EG'); $langs->loadLangs(array('main','bills','companies','products'));
function soc($n,$a,$t,$cc,$l){ global $db,$user,$mysoc; $s=new Societe($db); $s->name=$n; $s->client=1; $s->code_client=-1; $s->address=$a; $s->town=$t; $s->country_code=$cc; $s->country_id=$cc=='EG'?$mysoc->country_id:1; $s->default_lang=$l; $s->phone='010 0000 0000'; $r=$s->create($user); if ($r<0) echo 'soc ',$s->error,"\n"; return $s; }
$ar=soc('مكتبة الأمل','٨ شارع سعد زغلول','الإسكندرية','EG','ar_EG'); $en=soc('Smart Offices LLC','21 Corniche Road','Cairo','EG','ar_EG'); $fr=soc('Papeterie Dupont','3 rue des Lilas','Lyon','FR','fr_FR');
$P=array(array('ورق تصوير A4 - رزمة 500 ورقة',240,10),array('أقلام جاف زرقاء - علبة 50 قلم',175,4),array('ملف بلاستيك A4',12.5,60),array('HP LaserJet toner 85A',1850,1),array("ماكينة قص الورق اليدوية بذراع معدني وقاعدة خشبية، تقص حتى 12 ورقة في المرة الواحدة مقاس A3، مع مسطرة قياس بالسنتيمتر والبوصة",3260,1));
$ids=array(); foreach ($P as $n=>$p) { $x=new Product($db); $x->ref='P'.($n+1); $x->label=$p[0]; $x->price=$p[1]; $x->price_base_type='HT'; $x->tva_tx=14; $x->status=1; $x->status_buy=1; $x->type=0; $r=$x->create($user); if ($r<0) echo 'product ',$x->error,"\n"; $ids[]=$r; }
$note="التسليم خلال 3 أيام عمل من تاريخ الفاتورة.\nالاسترجاع خلال 14 يومًا بالفاتورة الأصلية، ورقم خدمة العملاء 02 3333 4444.";
function lines($o,$k,$many){ global $P,$ids; $t=0; foreach ($P as $n=>$p) { if ($k=='f') $r=$o->addline('',$p[1],$p[2],14,0,0,$ids[$n],$n==1?10:0,'','',0,0,'','HT'); elseif ($k=='p') $r=$o->addline('',$p[1],$p[2],14,0,0,$ids[$n],$n==1?10:0,'HT'); else $r=$o->addline('',$p[1],$p[2],14,0,0,$ids[$n],$n==1?10:0,0,0,'HT'); if ($r<0) echo 'line ',$o->error,"\n"; }
 for ($i=0;$i<$many;$i++) { $d='بند إضافي رقم '.($i+6).': خدمة توصيل وتركيب داخل القاهرة'; $r=$k=='f'?$o->addline($d,100+$i,1,14):$o->addline($d,100+$i,1,14); if ($r<0) echo 'line ',$o->error,"\n"; } }
$docs=array();
foreach (array(array('ar',$ar,0),array('en',$en,0),array('long',$ar,45),array('fr',$fr,0)) as $d) {
 $f=new Facture($db); $f->socid=$d[1]->id; $f->type=0; $f->date=dol_mktime(12,0,0,12,29,2026); $f->cond_reglement_id=1; $f->mode_reglement_id=4; $f->note_public=$d[0]=='fr'?'Livraison sous 3 jours.':$note; $r=$f->create($user); if ($r<0) echo 'invoice ',$f->error,"\n"; lines($f,'f',$d[2]); $f->fetch($f->id); $r=$f->validate($user); if ($r<0) echo 'validate ',$f->error,' ',join(',',$f->errors),"\n"; $f->fetch($f->id); $f->fetch_thirdparty(); $docs[]=array('invoice-'.$d[0],$f,$d[0]=='fr'?'fr_FR':'ar_EG');
}
$p=new Propal($db); $p->socid=$ar->id; $p->date=$p->datep=dol_mktime(12,0,0,12,29,2026); $p->duree_validite=15; $p->cond_reglement_id=1; $p->mode_reglement_id=4; $p->note_public=$note; $r=$p->create($user); if ($r<0) echo 'propal ',$p->error,"\n"; lines($p,'p',0); $p->fetch($p->id); $r=$p->valid($user); if ($r<0) echo 'valid ',$p->error,"\n"; $p->fetch($p->id); $docs[]=array('proposal-ar',$p,'ar_EG');
$o=new Commande($db); $o->socid=$ar->id; $o->date=$o->date_commande=dol_mktime(12,0,0,12,29,2026); $o->cond_reglement_id=1; $o->mode_reglement_id=4; $o->note_public=$note; $r=$o->create($user); if ($r<0) echo 'order ',$o->error,"\n"; lines($o,'c',0); $o->fetch($o->id); $r=$o->valid($user); if ($r<0) echo 'valid ',$o->error,"\n"; $o->fetch($o->id); $docs[]=array('order-ar',$o,'ar_EG');
@mkdir('/tmp/pdf'); chmod('/tmp/pdf',0777);
function make($d,$model,$tag){ global $conf,$langs,$db; $k=get_class($d[1]); $id=$d[1]->id; $d[1]=new $k($db); $d[1]->fetch($id); $d[1]->fetch_thirdparty(); $t=new Translate('',$conf); $t->setDefaultLang($d[2]); $t->loadLangs(array('main','bills','companies','products','dict','propal','orders'));
 $before=array($d[1]->note_public,$t->trans('DIRECTION'),$t->trans('CurrencyEGP')); require_once DOL_DOCUMENT_ROOT.'/core/class/hookmanager.class.php'; $GLOBALS['hookmanager']=new HookManager($GLOBALS['db']); $s=microtime(true); $r=$d[1]->generateDocument($model,$t); $after=array($d[1]->note_public,$t->trans('DIRECTION'),$t->trans('CurrencyEGP'));
 $f=DOL_DATA_ROOT.'/'.$d[1]->last_main_doc; $n="/tmp/pdf/$tag-$d[0]-$model.pdf"; $ok=is_file($f)&&copy($f,$n); echo $ok?'pdf ':'MISSING ',"$tag $d[0] $model result=$r ",$ok?filesize($n):0,' bytes ',round(microtime(true)-$s,2),'s',$before===$after?'':' LEFT CHANGED '.json_encode(array($before,$after),JSON_UNESCAPED_UNICODE),' ',$d[1]->error,"\n"; }
$stock=array('invoice'=>array('sponge','octopus'),'proposal'=>array('cyan','azur'),'order'=>array('eratosthene','einstein')); $mine=array('invoice'=>'arabic','proposal'=>'arabic_proposal','order'=>'arabic_order');
foreach ($docs as $d) foreach ($stock[strtok($d[0],'-')] as $m) make($d,$m,'stock');
$r=activateModule('modArabicDocs'); echo 'module on ',json_encode($r),"\n"; $conf->setValues($db);
$q=$db->query("SELECT nom,type FROM ".MAIN_DB_PREFIX."document_model WHERE nom LIKE 'arabic%'"); while ($x=$db->fetch_object($q)) echo 'model ',$x->nom,' ',$x->type,"\n";
foreach ($docs as $d) { foreach ($stock[strtok($d[0],'-')] as $m) make($d,$m,'hook'); make($d,$mine[strtok($d[0],'-')],'ours'); }
// part payment on the first one, then once more
$pay=new Paiement($db); $pay->datepaye=dol_now(); $pay->amounts=array($docs[0][1]->id=>2000); $pay->paiementid=4; $r=$pay->create($user); echo "payment $r ",$pay->error,"\n"; $docs[0][1]->fetch($docs[0][1]->id); $docs[0][1]->fetch_thirdparty(); $x=$docs[0]; $x[0]='invoice-paid'; make($x,'arabic','ours');
// the Saudi QR code option
$conf->global->INVOICE_ADD_ZATCA_QR_CODE='1'; $x[0]='invoice-qr'; make($x,'sponge','stock'); make($x,'arabic','ours'); $conf->global->INVOICE_ADD_ZATCA_QR_CODE='';
c('FACTURE_ADDON_PDF','arabic'); unActivateModule('modArabicDocs'); $q=$db->query("SELECT value FROM ".MAIN_DB_PREFIX."const WHERE name='FACTURE_ADDON_PDF'"); echo 'after off ',$db->fetch_object($q)->value,"\n"; $q=$db->query("SELECT count(*) as n FROM ".MAIN_DB_PREFIX."document_model WHERE nom LIKE 'arabic%'"); echo 'models left ',$db->fetch_object($q)->n,"\n";
activateModule('modArabicDocs'); echo "done\n";
