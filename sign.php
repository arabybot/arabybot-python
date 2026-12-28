<?php // each kind of hash written with SQL as the page tells people to, then a real sign-in through wp_signon
global $wpdb; $L=json_decode(file_get_contents('/w/ours.json'),true); $id=1; $u=get_userdata(1)->user_login;
foreach($L as $x){ if($x['p']!=='كلمة سر عربية ٢٠٢٦') continue; $wpdb->query("UPDATE {$wpdb->prefix}users SET user_pass = '".$x['h']."' WHERE user_login = '".$u."';"); clean_user_cache(1);
 $s=wp_authenticate($u,$x['p']); $after=$wpdb->get_var("SELECT user_pass FROM {$wpdb->prefix}users WHERE ID=1"); clean_user_cache(1);
 printf("  %-7s sign-in %s, stored afterwards as %s\n",$x['kind'],is_wp_error($s)?'REFUSED':'works',$after===$x['h']?'the same':substr($after,0,8)); }
echo '  column user_pass: '.$wpdb->get_row("SHOW COLUMNS FROM {$wpdb->prefix}users LIKE 'user_pass'")->Type."\n";
