SET TERM ^ ;
CREATE OR ALTER FUNCTION ar_k2 (s VARCHAR(255) CHARACTER SET UTF8)
RETURNS VARCHAR(255) CHARACTER SET UTF8
DETERMINISTIC
AS
BEGIN
  s = REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(s, 'أ', 'ا'), 'إ', 'ا'), 'آ', 'ا'), 'ٱ', 'ا'), 'ى', 'ي'), 'ئ', 'ي'), 'ی', 'ي'), 'ؤ', 'و'), 'ة', 'ه'), 'ک', 'ك');
  s = REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(s, _UTF8 x'D98B', ''), _UTF8 x'D98C', ''), _UTF8 x'D98D', ''), _UTF8 x'D98E', ''), _UTF8 x'D98F', ''), _UTF8 x'D990', ''), _UTF8 x'D991', ''), _UTF8 x'D992', ''), _UTF8 x'D9B0', ''), _UTF8 x'D980', '');
  s = REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(s, '٠', '0'), '١', '1'), '٢', '2'), '٣', '3'), '٤', '4'), '٥', '5'), '٦', '6'), '٧', '7'), '٨', '8'), '٩', '9');
  RETURN UPPER(s);
END^
SET TERM ; ^
COMMIT;
SET TERM ^ ;
CREATE OR ALTER FUNCTION ar_k3 (s VARCHAR(255) CHARACTER SET UTF8)
RETURNS VARCHAR(255) CHARACTER SET UTF8
DETERMINISTIC
AS
BEGIN
  IF (s = '') THEN RETURN s;
  IF (POSITION('أ' IN s) > 0) THEN s = REPLACE(s, 'أ', 'ا');
  IF (POSITION('إ' IN s) > 0) THEN s = REPLACE(s, 'إ', 'ا');
  IF (POSITION('آ' IN s) > 0) THEN s = REPLACE(s, 'آ', 'ا');
  IF (POSITION('ٱ' IN s) > 0) THEN s = REPLACE(s, 'ٱ', 'ا');
  IF (POSITION('ى' IN s) > 0) THEN s = REPLACE(s, 'ى', 'ي');
  IF (POSITION('ئ' IN s) > 0) THEN s = REPLACE(s, 'ئ', 'ي');
  IF (POSITION('ی' IN s) > 0) THEN s = REPLACE(s, 'ی', 'ي');
  IF (POSITION('ؤ' IN s) > 0) THEN s = REPLACE(s, 'ؤ', 'و');
  IF (POSITION('ة' IN s) > 0) THEN s = REPLACE(s, 'ة', 'ه');
  IF (POSITION('ک' IN s) > 0) THEN s = REPLACE(s, 'ک', 'ك');
  IF (POSITION(_UTF8 x'D98B' IN s) > 0) THEN s = REPLACE(s, _UTF8 x'D98B', '');
  IF (POSITION(_UTF8 x'D98C' IN s) > 0) THEN s = REPLACE(s, _UTF8 x'D98C', '');
  IF (POSITION(_UTF8 x'D98D' IN s) > 0) THEN s = REPLACE(s, _UTF8 x'D98D', '');
  IF (POSITION(_UTF8 x'D98E' IN s) > 0) THEN s = REPLACE(s, _UTF8 x'D98E', '');
  IF (POSITION(_UTF8 x'D98F' IN s) > 0) THEN s = REPLACE(s, _UTF8 x'D98F', '');
  IF (POSITION(_UTF8 x'D990' IN s) > 0) THEN s = REPLACE(s, _UTF8 x'D990', '');
  IF (POSITION(_UTF8 x'D991' IN s) > 0) THEN s = REPLACE(s, _UTF8 x'D991', '');
  IF (POSITION(_UTF8 x'D992' IN s) > 0) THEN s = REPLACE(s, _UTF8 x'D992', '');
  IF (POSITION(_UTF8 x'D9B0' IN s) > 0) THEN s = REPLACE(s, _UTF8 x'D9B0', '');
  IF (POSITION(_UTF8 x'D980' IN s) > 0) THEN s = REPLACE(s, _UTF8 x'D980', '');
  IF (POSITION('٠' IN s) > 0) THEN s = REPLACE(s, '٠', '0');
  IF (POSITION('١' IN s) > 0) THEN s = REPLACE(s, '١', '1');
  IF (POSITION('٢' IN s) > 0) THEN s = REPLACE(s, '٢', '2');
  IF (POSITION('٣' IN s) > 0) THEN s = REPLACE(s, '٣', '3');
  IF (POSITION('٤' IN s) > 0) THEN s = REPLACE(s, '٤', '4');
  IF (POSITION('٥' IN s) > 0) THEN s = REPLACE(s, '٥', '5');
  IF (POSITION('٦' IN s) > 0) THEN s = REPLACE(s, '٦', '6');
  IF (POSITION('٧' IN s) > 0) THEN s = REPLACE(s, '٧', '7');
  IF (POSITION('٨' IN s) > 0) THEN s = REPLACE(s, '٨', '8');
  IF (POSITION('٩' IN s) > 0) THEN s = REPLACE(s, '٩', '9');
  RETURN UPPER(s);
END^
SET TERM ; ^
COMMIT;
