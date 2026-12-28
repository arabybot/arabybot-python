CREATE TABLE p (id INT PRIMARY KEY, a VARCHAR(40), b VARCHAR(40));
COMMIT;
INSERT INTO p VALUES (1,'أحمد','احمد');
INSERT INTO p VALUES (2,'إيمان','ايمان');
INSERT INTO p VALUES (3,'آمال','امال');
INSERT INTO p VALUES (4,'على','علي');
INSERT INTO p VALUES (5,'هبة','هبه');
INSERT INTO p VALUES (6,'مُحَمَّد','محمد');
INSERT INTO p VALUES (7,'محـــمد','محمد');
INSERT INTO p VALUES (8,'سؤال','سوال');
INSERT INTO p VALUES (9,'فائز','فايز');
INSERT INTO p VALUES (10,'٠١٠','010');
INSERT INTO p VALUES (11,'شئ','شيء');
COMMIT;
SELECT id, ar_key(a) AS ka, IIF(ar_key(a) = ar_key(b),1,0) AS eq, IIF(ar_key(a) STARTING WITH ar_key(b),1,0) AS st, IIF(ar_key(a) CONTAINING ar_key(b),1,0) AS co, IIF(ar_key(a) LIKE ar_key(b),1,0) AS li FROM p ORDER BY id;
SELECT ar_key('Émile ali'), ar_key(NULL), ar_key('کیان') FROM rdb$database;
SELECT IIF(ar_key('حسن')=ar_key('حسين'),1,0), IIF(ar_key('عمر')=ar_key('عمرو'),1,0), IIF(ar_key('على')=ar_key('علا'),1,0) FROM rdb$database;
CREATE TABLE customers (id INT NOT NULL PRIMARY KEY, name VARCHAR(100));
COMMIT;
SET TERM ^;
EXECUTE BLOCK AS DECLARE i INT = 0; BEGIN
 WHILE (i < 200000) DO BEGIN i = i + 1;
  INSERT INTO customers VALUES (:i, CASE MOD(:i,5) WHEN 0 THEN 'أحمد ' WHEN 1 THEN 'محمود ' WHEN 2 THEN 'هبة ' WHEN 3 THEN 'مصطفى ' ELSE 'سارة ' END || :i);
 END END^
SET TERM ;^
COMMIT;
INSERT INTO customers VALUES (200001,'أحمد فؤاد');
INSERT INTO customers VALUES (200002,'احمد فواد');
INSERT INTO customers VALUES (200003,'أَحمد فُؤاد');
COMMIT;
SELECT 'START' FROM rdb$database;
SET STATS ON; SET PLAN ON;
SELECT id,name FROM customers WHERE name = 'احمد فؤاد';
SELECT id,name FROM customers WHERE ar_key(name) = ar_key('احمد فؤاد');
CREATE INDEX customers_ar_name ON customers COMPUTED BY (ar_key(name));
COMMIT;
SELECT id,name FROM customers WHERE ar_key(name) = ar_key('احمد فؤاد');
SELECT id,name FROM customers WHERE ar_key(name) STARTING WITH ar_key('أحمد فو');
SELECT COUNT(*) FROM customers WHERE ar_key(name) CONTAINING ar_key('فؤاد');
SELECT COUNT(ar_k2(name)) FROM customers;
SELECT COUNT(ar_k3(name)) FROM customers;
SELECT COUNT(ar_key(name)) FROM customers;
SET PLAN OFF; SET STATS OFF;
ALTER TABLE customers ADD name_key VARCHAR(100);
COMMIT;
SET TERM ^;
CREATE TRIGGER customers_ar_key FOR customers BEFORE INSERT OR UPDATE AS BEGIN NEW.name_key = ar_key(NEW.name); END^
SET TERM ;^
COMMIT;
UPDATE customers SET name = name;
COMMIT;
CREATE INDEX customers_name_key ON customers (name_key);
COMMIT;
SELECT 'STORED' FROM rdb$database;
SET STATS ON; SET PLAN ON;
SELECT COUNT(*) FROM customers WHERE name_key CONTAINING ar_key('فؤاد');
SELECT id,name FROM customers WHERE name_key = ar_key('احمد فؤاد');
SET PLAN OFF; SET STATS OFF;
SHOW INDEX;
