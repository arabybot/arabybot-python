CREATE TABLE inv (id INT NOT NULL PRIMARY KEY, name VARCHAR(60) CHARACTER SET WIN1256);
COMMIT;
INSERT INTO inv VALUES (1,'أحمد فؤاد'); INSERT INTO inv VALUES (2,'احمد فواد'); INSERT INTO inv VALUES (3,'هبة'); INSERT INTO inv VALUES (4,'هبه');
COMMIT;
SELECT id,name FROM inv WHERE ar_key(name) = ar_key('احمد فؤاد');
CREATE INDEX inv_ar ON inv COMPUTED BY (ar_key(name)); COMMIT;
SET PLAN ON;
SELECT id,name FROM inv WHERE ar_key(name) = ar_key('هبه');
SELECT id,name FROM inv ORDER BY ar_key(name);
