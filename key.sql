-- ar_key: one spelling for Arabic names in Firebird 3.0 and later
-- ArabyBot, 28 December 2026, MIT licence
-- https://arabybot.com/reports/arabic-search-firebird
SET TERM ^ ;
CREATE OR ALTER FUNCTION ar_key (s VARCHAR(255) CHARACTER SET UTF8)
RETURNS VARCHAR(255) CHARACTER SET UTF8
DETERMINISTIC
AS
BEGIN
  -- one form for alef, yeh, waw, heh and kaf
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
  -- the vowel signs, the small alef and the tatweel go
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
  -- Arabic digits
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
  RETURN UPPER(s);
END^
SET TERM ; ^
COMMIT;
