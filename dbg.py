p='src/test/java/com/arabybot/keycloak/NubusLoginIT.java'; s=open(p,encoding='utf-8').read()
a='        assertTrue(page.contains("Code aus WhatsApp eingeben"), page);\n        second'
assert s.count(a)==1
s=s.replace(a,'        System.out.println("ROW AGAIN " + second.address() + " | " + page.replaceAll("(?s)<(script|style).*?</\\\\1>|<[^>]+>", " ").replaceAll("\\\\s+", " "));\n        System.out.println("ROW LOG " + keycloak.getLogs().lines().filter(l -> l.contains("WARN") || l.contains("ERROR") || l.contains("Exception")).skip(18).limit(25).collect(java.util.stream.Collectors.joining("\\nROW LOG ")));\n'+a)
open(p,'w',encoding='utf-8').write(s)
