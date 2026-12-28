SET PLAN ON;
SELECT id,name FROM inv WHERE ar_key(name) = ar_key('احمد فؤاد');
SELECT id FROM customers WHERE ar_key(name) = ar_key('احمد فؤاد');
