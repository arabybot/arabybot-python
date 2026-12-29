TRUNCATE tl_domain_expiry; DELETE FROM tl_page;
INSERT INTO tl_domain_expiry (tstamp,address,watched,domain,domain_expires,certificate_expires,certificate_note,checked) VALUES
(1,'example.org',1,'example.org',UNIX_TIMESTAMP()+241*86400+7200,UNIX_TIMESTAMP()+61*86400+7200,'',UNIX_TIMESTAMP()),
(1,'shop.example.org',1,'example.org',UNIX_TIMESTAMP()+241*86400+7200,UNIX_TIMESTAMP()+3*86400+7200,'',UNIX_TIMESTAMP()),
(1,'example.net',1,'example.net',UNIX_TIMESTAMP()+12*86400+7200,UNIX_TIMESTAMP()+74*86400+7200,'',UNIX_TIMESTAMP()),
(1,'old-campaign.example.com',0,'',0,0,'',0),
(1,'xn--mnchen-3ya.de',1,'',0,0,'',0);
