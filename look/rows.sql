INSERT INTO tl_nc_gateway (id,tstamp,title,type,whatsapp_provider,whatsapp_phone_number_id,whatsapp_token,whatsapp_country,whatsapp_per_number,whatsapp_per_hour) VALUES
 (1,1,'WhatsApp','whatsapp','meta','105512345678901','trial-token','49',3,60),(2,1,'WhatsApp via ArabyBot','whatsapp','arabybot','','trial-token','49',3,60);
INSERT INTO tl_nc_notification (id,tstamp,title,type) VALUES (1,1,'New enquiry','core_form');
INSERT INTO tl_nc_message (id,pid,tstamp,sorting,title,gateway,published) VALUES (1,1,1,128,'To the customer',1,1);
INSERT INTO tl_nc_language (id,pid,tstamp,language,fallback,whatsapp_to,whatsapp_template,whatsapp_language,whatsapp_variables) VALUES (1,1,1,'en',1,'##form_phone##','enquiry_received','en','##form_name##\nPage: ##form_page##');
