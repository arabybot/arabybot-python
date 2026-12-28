SET PLAN ON;
SELECT id FROM customers WHERE ar_key(name) = ar_key('احمد فؤاد');
INSERT INTO customers (id,name) VALUES (99,'إحمد فؤاد');
SELECT id,name_key FROM customers WHERE name_key CONTAINING ar_key('فؤاد');
