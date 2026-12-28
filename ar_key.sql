SET TERM ^ ;
CREATE OR ALTER FUNCTION ar_key (s VARCHAR(2000) CHARACTER SET UTF8)
RETURNS VARCHAR(2000) CHARACTER SET UTF8
DETERMINISTIC
AS
BEGIN
  s = REPLACE(s, 'أ', 'ا');
  s = REPLACE(s, 'إ', 'ا');
  s = REPLACE(s, 'آ', 'ا');
  s = REPLACE(s, 'ٱ', 'ا');
  s = REPLACE(s, 'ى', 'ي');
  s = REPLACE(s, 'ئ', 'ي');
  s = REPLACE(s, 'ی', 'ي');
  s = REPLACE(s, 'ؤ', 'و');
  s = REPLACE(s, 'ة', 'ه');
  s = REPLACE(s, 'ک', 'ك');
  IF (s SIMILAR TO '%[ً-ْٰـ٠-٩۰-۹]%') THEN
  BEGIN
    s = REPLACE(s, _UTF8 x'D98B', '');
    s = REPLACE(s, _UTF8 x'D98C', '');
    s = REPLACE(s, _UTF8 x'D98D', '');
    s = REPLACE(s, _UTF8 x'D98E', '');
    s = REPLACE(s, _UTF8 x'D98F', '');
    s = REPLACE(s, _UTF8 x'D990', '');
    s = REPLACE(s, _UTF8 x'D991', '');
    s = REPLACE(s, _UTF8 x'D992', '');
    s = REPLACE(s, _UTF8 x'D9B0', '');
    s = REPLACE(s, _UTF8 x'D980', '');
    s = REPLACE(s, '٠', '0');
    s = REPLACE(s, '١', '1');
    s = REPLACE(s, '٢', '2');
    s = REPLACE(s, '٣', '3');
    s = REPLACE(s, '٤', '4');
    s = REPLACE(s, '٥', '5');
    s = REPLACE(s, '٦', '6');
    s = REPLACE(s, '٧', '7');
    s = REPLACE(s, '٨', '8');
    s = REPLACE(s, '٩', '9');
    s = REPLACE(s, '۰', '0');
    s = REPLACE(s, '۱', '1');
    s = REPLACE(s, '۲', '2');
    s = REPLACE(s, '۳', '3');
    s = REPLACE(s, '۴', '4');
    s = REPLACE(s, '۵', '5');
    s = REPLACE(s, '۶', '6');
    s = REPLACE(s, '۷', '7');
    s = REPLACE(s, '۸', '8');
    s = REPLACE(s, '۹', '9');
  END
  RETURN UPPER(s);
END^
SET TERM ; ^
COMMIT;
