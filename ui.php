<?php
// a draft invoice, a draft quote and an order for the screens; and clears what the first part left
if (!defined('NOSESSION')) define('NOSESSION','1');
$_SERVER['REQUEST_URI']='/'; $_SERVER['SCRIPT_NAME']='t.php'; require '/var/www/html/master.inc.php';
foreach (array('core/lib/admin.lib.php','user/class/user.class.php','societe/class/societe.class.php','compta/facture/class/facture.class.php','comm/propal/class/propal.class.php') as $f) require_once DOL_DOCUMENT_ROOT.'/'.$f;
error_reporting(0); $user=new User($db); $user->fetch(1); if (method_exists($user,'loadRights')) $user->loadRights(); else $user->getrights(); $P=MAIN_DB_PREFIX;
if (($argv[1]??'')==='lang') { $db->query("DELETE FROM {$P}user_param WHERE fk_user=1 AND param='MAIN_LANG_DEFAULT'"); $db->query("INSERT INTO {$P}user_param (fk_user,entity,param,value) VALUES (1,1,'MAIN_LANG_DEFAULT','".$db->escape($argv[2])."')"); exit; }
foreach (array('API_KEY','RULES','HOURS','CONSENT','BEFORE','AFTER') as $k) dolibarr_del_const($db,'ARABYBOTWHATSAPP_'.$k,1);
dolibarr_set_const($db,'ARABYBOTWHATSAPP_API_URL','https://api.stand.test/api/v1','chaine',0,'',1); $db->query("DELETE FROM {$P}arabybotwhatsapp_message");
$q=$db->query("SELECT rowid FROM {$P}societe WHERE nom='Papeterie Atlas'"); $s=$db->fetch_object($q)->rowid; 
foreach (array($s,0) as $n=>$sid) { if (!$sid) { $x=new Societe($db); $x->name='Bureau Rif'; $x->client=1; $x->code_client=-1; $x->phone='0661230009'; $x->country_id=12; $x->default_lang='fr_FR'; $sid=$x->create($user); }
 $f=new Facture($db); $f->socid=$sid; $f->type=0; $f->date=dol_now(); $f->cond_reglement_id=1; $f->mode_reglement_id=4; $f->date_lim_reglement=dol_now()+20*86400; $r=$f->create($user); $f->addline('Ramettes A4, 80 g',50,20,20); echo "invoice $r\n"; }
