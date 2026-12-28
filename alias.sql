CREATE ALIAS one_spelling DETERMINISTIC AS '
String oneSpelling(String s) {
  if (s == null) return null;
  String from = "أإآٱىیئؤةک٠١٢٣٤٥٦٧٨٩", to = "اااايييوهك0123456789";
  StringBuilder b = new StringBuilder();
  for (char c : s.toCharArray()) {
    if (c == 0x640 || c >= 0x64B && c <= 0x652 || c == 0x670) continue;
    int i = from.indexOf(c);
    b.append(i < 0 ? c : to.charAt(i));
  }
  return b.toString();
}';
