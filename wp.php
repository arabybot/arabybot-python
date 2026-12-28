<?php // run with wp eval-file: judge our hashes, then write WordPress's own for the other direction
$L=json_decode(file_get_contents('/w/ours.json'),true); $r=[];
foreach($L as $x){ $k=$x['kind']; $r[$k]??=[0,0]; $p=trim($x['p']);
 $ok=wp_check_password($p,$x['h']); $no=wp_check_password($p.'x',$x['h']); $r[$k][0]+=$ok?1:0; $r[$k][1]+=$no?1:0; $r[$k][2]=($r[$k][2]??0)+1; }
echo 'WordPress '.get_bloginfo('version').' PHP '.PHP_VERSION."\n"; foreach($r as $k=>$v) echo "  $k: right password accepted $v[0] of $v[2], one letter more accepted $v[1]\n";
$o=[]; foreach(array_unique(array_column($L,'p')) as $p) $o[]=['p'=>$p,'h'=>wp_hash_password($p)];
echo '  its own hash starts with '.substr($o[0]['h'],0,8)."\n"; file_put_contents('/w/wp-'.get_bloginfo('version').'.json',json_encode($o));
