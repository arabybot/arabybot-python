SET BAIL OFF;
SET TERM ^;
CREATE FUNCTION ar_key (s VARCHAR(2000) CHARACTER SET UTF8)
RETURNS VARCHAR(2000) CHARACTER SET UTF8
DETERMINISTIC
AS
BEGIN
  s = REPLACE(REPLACE(REPLACE(REPLACE(s, 'أ', 'ا'), 'إ', 'ا'), 'آ', 'ا'), 'ٱ', 'ا');
  s = REPLACE(REPLACE(s, 'ى', 'ي'), 'ئ', 'ي');
  s = REPLACE(s, 'ؤ', 'و');
  s = REPLACE(s, 'ة', 'ه');
  RETURN s;
END^
SET TERM ;^
COMMIT;
SELECT id, a, b, ar_key(a) AS ka, IIF(ar_key(a) = ar_key(b),1,0) AS fn, IIF(ar_key(a) COLLATE UNICODE_CI_AI = ar_key(b),1,0) AS fnai FROM p ORDER BY id;
CREATE TABLE customers (id INT NOT NULL PRIMARY KEY, name VARCHAR(100) CHARACTER SET UTF8);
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
SET STATS ON; SET PLAN ON;
SELECT id,name FROM customers WHERE name = 'احمد فؤاد';
SELECT id,name FROM customers WHERE name COLLATE UNICODE_CI_AI = 'احمد فؤاد';
SELECT id,name FROM customers WHERE ar_key(name) COLLATE UNICODE_CI_AI = ar_key('احمد فؤاد');
SET PLAN OFF; SET STATS OFF;
CREATE INDEX customers_ar ON customers COMPUTED BY (CAST(ar_key(name) AS VARCHAR(100) CHARACTER SET UTF8) COLLATE UNICODE_CI_AI);
COMMIT;
SET STATS ON; SET PLAN ON;
SELECT id,name FROM customers WHERE CAST(ar_key(name) AS VARCHAR(100) CHARACTER SET UTF8) COLLATE UNICODE_CI_AI = ar_key('احمد فؤاد');
SELECT id,name FROM customers WHERE CAST(ar_key(name) AS VARCHAR(100) CHARACTER SET UTF8) COLLATE UNICODE_CI_AI STARTING WITH ar_key('أحمد فو');
SELECT COUNT(*) FROM customers WHERE CAST(ar_key(name) AS VARCHAR(100) CHARACTER SET UTF8) COLLATE UNICODE_CI_AI CONTAINING ar_key('فؤاد');
SET PLAN OFF; SET STATS OFF;
ALTER TABLE customers ADD name_key COMPUTED BY (CAST(ar_key(name) AS VARCHAR(100) CHARACTER SET UTF8) COLLATE UNICODE_CI_AI);
COMMIT;
CREATE INDEX customers_key ON customers COMPUTED BY (name_key);
COMMIT;
SET STATS ON; SET PLAN ON;
SELECT id,name FROM customers WHERE name_key = ar_key('احمد فؤاد');
SELECT id,name FROM customers WHERE name_key STARTING WITH ar_key('احمد فو');
