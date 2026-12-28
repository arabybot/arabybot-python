CREATE FUNCTION one_spelling(text) RETURNS text
IMMUTABLE STRICT PARALLEL SAFE LANGUAGE sql AS $$
  SELECT translate($1,
    U&'أإآٱىیئؤةک٠١٢٣٤٥٦٧٨٩\0640\064B\064C\064D\064E\064F\0650\0651\0652\0670',
    'اااايييوهك0123456789')
$$;
CREATE INDEX customers_key ON customers (one_spelling(name) text_pattern_ops);
