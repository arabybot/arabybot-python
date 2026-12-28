CREATE TABLE customers (id INT NOT NULL PRIMARY KEY, name VARCHAR(100) CHARACTER SET UTF8);
CREATE TABLE inv (id INT NOT NULL PRIMARY KEY, name VARCHAR(60) CHARACTER SET WIN1256);
COMMIT;
INSERT INTO customers VALUES (1,'أحمد فؤاد'); INSERT INTO customers VALUES (2,'احمد فواد'); INSERT INTO customers VALUES (3,'أَحمد فُؤاد'); INSERT INTO customers VALUES (4,'يوسف'); INSERT INTO customers VALUES (5,'پيتر'); INSERT INTO customers VALUES (6,'آدم'); INSERT INTO customers VALUES (7,'چيهان');
INSERT INTO inv VALUES (1,'هبة'); INSERT INTO inv VALUES (2,'هبه'); INSERT INTO inv VALUES (3,'هِبَة'); INSERT INTO inv VALUES (4,'پيتر'); INSERT INTO inv VALUES (5,'آدم'); INSERT INTO inv VALUES (6,'محمد');
COMMIT;
SET PLAN ON;
CREATE INDEX customers_ar_name ON customers COMPUTED BY (ar_key(name));

SELECT * FROM customers WHERE ar_key(name) = ar_key('احمد فؤاد');
SELECT * FROM customers WHERE ar_key(name) STARTING WITH ar_key('احمد');
COMMIT;
ALTER TABLE customers ADD name_key VARCHAR(255) CHARACTER SET UTF8;
COMMIT;

SET TERM ^ ;
CREATE TRIGGER customers_name_key FOR customers
BEFORE INSERT OR UPDATE AS
BEGIN
  NEW.name_key = ar_key(NEW.name);
END^
SET TERM ; ^
COMMIT;

UPDATE customers SET name = name;   -- fills the old rows
COMMIT;

SELECT * FROM customers WHERE name_key CONTAINING ar_key('فؤاد');
COMMIT;
CREATE INDEX inv_ar ON inv COMPUTED BY (ar_key(name));   -- name VARCHAR(60) CHARACTER SET WIN1256
SELECT * FROM inv WHERE ar_key(name) = ar_key('هبه');       -- هبة
COMMIT;
CREATE COLLATION win1256_ci_ai FOR WIN1256
  FROM EXTERNAL ('WIN1256_UNICODE') PAD SPACE
  CASE INSENSITIVE ACCENT INSENSITIVE;
COMMIT;
SELECT name FROM customers ORDER BY name COLLATE UNICODE;     -- UTF8
SELECT name FROM inv ORDER BY name COLLATE win1256_ci_ai;     -- WIN1256
SELECT id FROM inv WHERE name COLLATE win1256_ci_ai = 'مُحمد';
CREATE COLLATION AR_AI FOR UTF8 FROM UNICODE CASE INSENSITIVE ACCENT INSENSITIVE 'LOCALE=ar';
COMMIT;
SELECT IIF(_UTF8'أحمد' COLLATE AR_AI = 'احمد',1,0), IIF(_UTF8'أحمد' COLLATE AR_AI LIKE 'احمد',1,0), IIF(_UTF8'على' COLLATE AR_AI LIKE 'علي',1,0) FROM rdb$database;
SELECT ar_key(LPAD('x',300,'x')) FROM rdb$database;
ALTER INDEX customers_ar_name INACTIVE; COMMIT; ALTER INDEX customers_ar_name ACTIVE; COMMIT;
SELECT COUNT(*) FROM customers WHERE ar_key(name) = ar_key('احمد فؤاد');
