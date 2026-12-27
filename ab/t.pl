# the reading of names, without ExifTool: perl t.pl
use strict;
package FakeET; sub new { bless {} } sub Open { my ($s,$fh,$p)=@_; return open $$fh ? $fh : $fh,'<',$p } package main;
{ no strict 'refs'; }
do './whatsapp.config' or die "config: $@ $!";
my $dir='/tmp/none'; my ($ok,$bad)=(0,0);
sub is { my ($n,$w,$f)=@_; my @g=WhatsAppDates::Find(FakeET->new,$n,$dir); my $g=join ' | ',@g; my $x=$w?"$w | $f":''; if($g eq $x){$ok++}else{$bad++;print "WRONG $n\n  got  $g\n  want $x\n"} }
is('IMG-20261227-WA0012.jpg','2026:12:27 12:00:12','file name, day only');
is('IMG-20210628-WA0074.jpg','2021:06:28 12:01:14','file name, day only');
is('VID-20240229-WA0003.mp4','2024:02:29 12:00:03','file name, day only');
is('img-20240229-wa0003(1).jpg','2024:02:29 12:00:03','file name, day only');
is('IMG-20230229-WA0003.jpg','','');
is('PTT-20261227-WA0001.opus','2026:12:27 12:00:01','file name, day only');
is('IMG-20261227-WA99999.jpg','2026:12:27 23:59:59','file name, day only');
is('WhatsApp Image 2026-12-27 at 14.05.33.jpeg','2026:12:27 14:05:33','file name');
is('WhatsApp Image 2026-12-27 at 2.05.33 PM.jpeg','2026:12:27 14:05:33','file name');
is('WhatsApp Image 2026-12-27 at 12.05.33 AM (2).jpeg','2026:12:27 00:05:33','file name');
is('WhatsApp Video 2026-12-27 at 14.05.33_a1b2c3d4.mp4','2026:12:27 14:05:33','file name');
is('WhatsApp-Image-2025-10-27-at-14.05.33-1.jpeg','2025:10:27 14:05:33','file name');
is('WhatsApp Bild 2026-12-27 um 14.05.33_a1b2c3d4.jpg','2026:12:27 14:05:33','file name');
is('Imagen de WhatsApp 2026-12-27 a las 14.05.33_a1b2c3d4.jpg','2026:12:27 14:05:33','file name');
is('صورة واتساب بتاريخ 1447-05-14 في 09.56.01_988375b7.jpg','2025:11:05 09:56:01','file name');
is('صورة-واتساب-بتاريخ-1447-05-14-في-09.56.01_988375b7-2.jpg','2025:11:05 09:56:01','file name');
is('صورة واتساب بتاريخ ١٤٤٧-٠٥-١٤ في ٠٩.٥٦.٠١_988375b7.jpg','2025:11:05 09:56:01','file name');
is('صورة واتساب بتاريخ 1447-05-31 في 09.56.01.jpg','','');
is('WhatsApp Image 2026-12-27.jpg','2026:12:27 12:00:00','file name, day only');
is('00000012-PHOTO-2026-12-27-14-05-33.jpg','2026:12:27 14:05:33','file name');
is('00000013-AUDIO-2026-12-27-00-00-00.opus','2026:12:27 00:00:00','file name');
is('DSC_20261227_140533.jpg','',''); is('Screenshot 2026-12-27 at 14.05.33.png','',''); is('IMG_20261227_140533.jpg','',''); is('WhatsApp.jpg','','');
is('WhatsApp Image 1998-12-27 at 14.05.33.jpg','','');
# chats
mkdir 't-chat'; $dir='t-chat';
sub chat { my ($n,$t)=@_; unlink glob 't-chat/*.txt'; open my $f,'>',"t-chat/$n"; print $f $t; close $f; %WhatsAppDates::X=(); $dir = "t-chat" . ('/.' x ++$main::k); }
chat('WhatsApp Chat with Sara.txt',"\xef\xbb\xbf27/12/2026, 14:05 - Sara: IMG-20261227-WA0012.jpg (file attached)\n27/12/2026, 14:05 - Sara: IMG-20261227-WA0013.jpg (file attached)\nnice\n28/12/2026, 00:01 - Sara: IMG-20261227-WA0014.jpg (file attached)\n");
is('IMG-20261227-WA0012.jpg','2026:12:27 14:05:00','chat export'); is('IMG-20261227-WA0013.jpg','2026:12:27 14:05:01','chat export'); is('IMG-20261227-WA0014.jpg','2026:12:28 00:01:00','chat export'); is('IMG-20261227-WA0015.jpg','2026:12:27 12:00:15','file name, day only'); is('IMG-20261227-WA0012(1).jpg','2026:12:27 14:05:00','chat export');
chat('chat.txt',"3/4/26, 2:05\xe2\x80\xafPM - Sam: \xe2\x80\x8eIMG-20260304-WA0001.jpg (file attached)\n"); is('IMG-20260304-WA0001.jpg','2026:03:04 14:05:00','chat export'); is('IMG-20260403-WA0001.jpg','2026:04:03 12:00:01','file name, day only');
chat('محادثة واتساب مع سارة.txt',"٢٧\xe2\x80\x8f/١٢\xe2\x80\x8f/٢٠٢٦، ٢:٠٥ م - سارة: \xe2\x80\x8fIMG-20261227-WA0012.jpg (الملف مرفق)\n٢٧\xe2\x80\x8f/١٢\xe2\x80\x8f/٢٠٢٦، ٩:٠٥ ص - سارة: \xe2\x80\x8fVID-20261227-WA0001.mp4 (الملف مرفق)\n"); is('IMG-20261227-WA0012.jpg','2026:12:27 14:05:00','chat export'); is('VID-20261227-WA0001.mp4','2026:12:27 09:05:00','chat export');
chat('a.txt',"14/05/1447, 09:56 - سارة: IMG-20251105-WA0012.jpg (الملف مرفق)\n"); is('IMG-20251105-WA0012.jpg','2025:11:05 09:56:00','chat export');
chat('b.txt',"01/01/2020, 09:56 - x: IMG-20251105-WA0012.jpg (file attached)\n"); is('IMG-20251105-WA0012.jpg','2025:11:05 12:00:12','file name, day only');
# every day of 1430 to 1480 against ICU: done in hijri-check
print "ok $ok, wrong $bad\n";
