<?php
// a customer, a product and one validated invoice in Arabic, then its PDF
if (!defined('NOSESSION')) define('NOSESSION','1');
$_SERVER['REQUEST_URI']='/'; $_SERVER['SCRIPT_NAME']='doli.php';
require '/var/www/html/master.inc.php';
require_once DOL_DOCUMENT_ROOT.'/core/lib/admin.lib.php';
require_once DOL_DOCUMENT_ROOT.'/user/class/user.class.php';
require_once DOL_DOCUMENT_ROOT.'/societe/class/societe.class.php';
require_once DOL_DOCUMENT_ROOT.'/product/class/product.class.php';
require_once DOL_DOCUMENT_ROOT.'/compta/facture/class/facture.class.php';
$lang=$argv[1] ?? 'ar_EG';
dolibarr_set_const($db,'MAIN_LANG_DEFAULT',$lang,'chaine',0,'',1);
dolibarr_set_const($db,'MAIN_INFO_SOCIETE_NOM','شركة النيل للأدوات المكتبية','chaine',0,'',1);
dolibarr_set_const($db,'MAIN_INFO_SOCIETE_ADDRESS','١٥ شارع التحرير، الدقي','chaine',0,'',1);
dolibarr_set_const($db,'MAIN_INFO_SOCIETE_TOWN','الجيزة','chaine',0,'',1);
dolibarr_set_const($db,'MAIN_MONNAIE','EGP','chaine',0,'',1);
$conf->setValues($db); $conf->currency='EGP';
$user=new User($db); $user->fetch(1); $user->loadRights();
$mysoc=new Societe($db); $mysoc->setMysoc($conf);
$langs->setDefaultLang($lang); $langs->loadLangs(array('main','bills','companies','products'));
$s=new Societe($db); $s->name='مكتبة الأمل'; $s->client=1; $s->code_client=-1; $s->address='٨ شارع سعد زغلول'; $s->town='الإسكندرية'; $s->country_id=$mysoc->country_id; $s->country_code='EG';
$r=$s->create($user); echo "customer $r ".$s->error."\n";
$ids=array();
foreach (array(array('ورق تصوير A4 - رزمة 500 ورقة',240),array('أقلام جاف زرقاء - علبة 50 قلم',175),array('ملف بلاستيك A4',12.5)) as $n=>$p) {
  $x=new Product($db); $x->ref='P'.($n+1); $x->label=$p[0]; $x->price=$p[1]; $x->price_base_type='HT'; $x->tva_tx=14; $x->status=1; $x->status_buy=1; $x->type=0; $r=$x->create($user); echo "product $r ".$x->error."\n"; $ids[]=array($r,$p);
}
$f=new Facture($db); $f->socid=$s->id; $f->type=0; $f->date=dol_now(); $f->cond_reglement_id=1; $f->model_pdf='sponge'; $r=$f->create($user); echo "invoice $r ".$f->error."\n";
$q=array(10,4,60); foreach ($ids as $n=>$i) { $r=$f->addline('',$i[1][1],$q[$n],14,0,0,$i[0],0,'','',0,0,'','HT'); echo "line $r ".$f->error."\n"; }
$f->fetch($f->id); $r=$f->validate($user); echo "validate $r ".$f->error.' '.join(',',$f->errors)."\n"; $f->fetch($f->id);
$o=new Translate('',$conf); $o->setDefaultLang($lang); $o->loadLangs(array('main','bills','companies','products','dict'));
$r=$f->generateDocument('sponge',$o); echo "pdf $r ".$f->error.' '.join(',',$f->errors)."\n";
echo $f->ref.' '.$f->total_ht.' '.$f->total_ttc."\n"; passthru('find /var/www/documents -name "*.pdf"');
