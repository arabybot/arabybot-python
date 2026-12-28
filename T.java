import java.sql.*; import java.util.*; import java.nio.file.*;
public class T {
  static String[][] P={{"أحمد","احمد"},{"إيمان","ايمان"},{"آمال","امال"},{"على","علي"},{"هبة","هبه"},{"مُحَمَّد","محمد"},{"محـــمد","محمد"},{"سؤال","سوال"},{"فائز","فايز"},{"٠١٠","010"},{"شئ","شيء"},{"یاسر","ياسر"},
    {"حسن","حسين"},{"عمر","عمرو"},{"على","علا"},{"Ahmed","ahmed"}};
  static String KEY="TRANSLATE(REGEXP_REPLACE(CAST(? AS VARCHAR), '[\\u0640\\u064B-\\u0652\\u0670]', ''), 'أإآٱىیئؤةک٠١٢٣٤٥٦٧٨٩', 'اااايييوهك0123456789')";
  static void out(String s){ System.out.println(s); }
  static String err(Throwable e){ String m=String.valueOf(e.getMessage()); return e.getClass().getSimpleName()+": "+m.split("\n")[0]; }
  static int one(Connection c,String q,String... a) throws Exception { PreparedStatement p=c.prepareStatement(q); for(int i=0;i<a.length;i++) p.setString(i+1,a[i]); ResultSet r=p.executeQuery(); r.next(); return r.getInt(1); }
  static void pairs(Connection c,String label,String type) throws Exception {
    Statement s=c.createStatement(); s.execute("create table q(name "+type+")"); out("== "+label);
    for(String[] p:P){ s.execute("delete from q"); PreparedStatement i=c.prepareStatement("insert into q values(?)"); i.setString(1,p[0]); i.execute();
      out(p[0]+" · "+p[1]+"  =:"+one(c,"select count(*) from q where name = ?",p[1])+" LIKE:"+one(c,"select count(*) from q where name like ?","%"+p[1]+"%")+" ILIKE:"+il(c,p[1])+" REV=:"+rev(c,p)); }
    s.execute("drop table q"); }
  static String il(Connection c,String w){ try{ return ""+one(c,"select count(*) from q where name ilike ?","%"+w+"%"); }catch(Exception e){ return "err"; } }
  static int rev(Connection c,String[] p) throws Exception { Statement s=c.createStatement(); s.execute("delete from q"); PreparedStatement i=c.prepareStatement("insert into q values(?)"); i.setString(1,p[1]); i.execute(); return one(c,"select count(*) from q where name = ?",p[0]); }
  static void order(Connection c,String label) throws Exception { Statement s=c.createStatement(); s.execute("create table o(name varchar(40))");
    for(String n:new String[]{"يوسف","إبراهيم","أحمد","باسم","آدم","اسماء","گلنار","پيتر","چيهان","هند","وليد","منى","سعاد"}){PreparedStatement q=c.prepareStatement("insert into o values(?)");q.setString(1,n);q.execute();}
    ResultSet r=s.executeQuery("select name from o order by name"); StringBuilder b=new StringBuilder(); while(r.next()) b.append(r.getString(1)).append(" | "); out("order "+label+": "+b); s.execute("drop table o"); }
  static String read(String f) throws Exception { return new String(Files.readAllBytes(Paths.get(f)),"UTF-8"); }
  public static void main(String[] a) throws Exception {
    boolean icu=false; try{Class.forName("com.ibm.icu.text.Collator");icu=true;}catch(Throwable x){}
    out("java "+System.getProperty("java.version")+" icu4j: "+icu+" default charset "+java.nio.charset.Charset.defaultCharset());
    try(Connection c=DriverManager.getConnection("jdbc:h2:mem:a","sa","")){ out("h2 "+c.getMetaData().getDatabaseProductVersion()); pairs(c,"default","varchar(80)"); pairs(c,"VARCHAR_IGNORECASE","varchar_ignorecase(80)"); order(c,"default"); }catch(Exception e){out("ERR "+err(e));}
    for(String m:new String[]{"MySQL","MariaDB","PostgreSQL","Oracle","MSSQLServer"}) try(Connection c=DriverManager.getConnection("jdbc:h2:mem:m"+m+";MODE="+m,"sa","")){ pairs(c,"MODE="+m,"varchar(80)"); }catch(Exception e){out("ERR "+m+" "+err(e));}
    for(String k:new String[]{"ar STRENGTH PRIMARY","ar STRENGTH SECONDARY"}) try(Connection c=DriverManager.getConnection("jdbc:h2:mem:c"+k.length(),"sa","")){ c.createStatement().execute("SET COLLATION "+k); pairs(c,"SET COLLATION "+k,"varchar(80)"); order(c,k); }catch(Exception e){out("ERR "+k+" "+err(e));}
    // collation: in the URL, with INIT, after a table exists, one column only
    for(String u:new String[]{"jdbc:h2:mem:u1;COLLATION=ar STRENGTH PRIMARY","jdbc:h2:mem:u2;INIT=SET COLLATION ar STRENGTH PRIMARY"}) try(Connection c=DriverManager.getConnection(u,"sa","")){ out(u+" -> على=علي "+one(c,"select case when 'على'='علي' then 1 else 0 end")); }catch(Exception e){out("ERR "+u+" "+err(e));}
    try(Connection c=DriverManager.getConnection("jdbc:h2:mem:late","sa","")){ Statement s=c.createStatement(); s.execute("create table x(name varchar(9))"); s.execute("SET COLLATION ar STRENGTH PRIMARY"); out("collation after a table: accepted"); }catch(Exception e){out("collation after a table: "+err(e));}
    // the page's table
    try(Connection c=DriverManager.getConnection("jdbc:h2:mem:key","sa","")){ Statement s=c.createStatement(); s.execute("RUNSCRIPT FROM 'key.sql' CHARSET 'UTF-8'"); out("key.sql ran");
      for(String[] p:P){ s.execute("delete from customers"); PreparedStatement i=c.prepareStatement("insert into customers(name) values(?)"); i.setString(1,p[0]); i.execute();
        out("key "+p[0]+" · "+p[1]+" = "+one(c,"SELECT count(*) FROM customers WHERE name_key = "+KEY,p[1])+" prefix "+one(c,"SELECT count(*) FROM customers WHERE name_key LIKE "+KEY+" || '%'",p[1].substring(0,Math.min(3,p[1].length()))) + " inside "+one(c,"SELECT count(*) FROM customers WHERE name_key LIKE '%' || "+KEY+" || '%'",p[1])); }
      s.execute("delete from customers"); 
      try{ s.execute(read("alias.sql")); out("alias.sql ran");
        for(String[] p:P){ out("alias "+p[0]+" · "+p[1]+" "+one(c,"select case when one_spelling(cast(? as varchar)) = one_spelling(cast(? as varchar)) then 1 else 0 end",p[0],p[1])); }
        String all="أإآٱىیئؤةک٠١٢٣٤٥٦٧٨٩ مُحَمَّد محـــمد Ahmed ، ؟ ٪ پچژگ ۰۱۲ شيء"; PreparedStatement q=c.prepareStatement("select one_spelling(cast(? as varchar)), "+KEY); q.setString(1,all); q.setString(2,all); ResultSet r=q.executeQuery(); r.next(); out("alias equals expression: "+r.getString(1).equals(r.getString(2))+" "+r.getString(1));
        r=s.executeQuery("select one_spelling(null)"); r.next(); out("null -> "+r.getString(1));
      }catch(Exception e){out("ERR alias "+err(e));}
      s.execute("insert into customers(name) values('أحمد فؤاد'),('احمد فواد'),('أَحمد فُؤاد'),('حسن علي')");
      s.execute("insert into customers(name) select 'اسم ' || x from system_range(1,200000)"); s.execute("analyze");
      String[] qs={"SELECT * FROM customers WHERE name_key = one_spelling('احمد فؤاد')","SELECT * FROM customers WHERE name_key LIKE one_spelling('احمد') || '%'","SELECT * FROM customers WHERE one_spelling(name) = one_spelling('احمد فؤاد')","SELECT * FROM customers WHERE name_key LIKE '%' || one_spelling('فؤاد') || '%'","SELECT * FROM customers WHERE name = 'احمد فؤاد'"};
      for(String q:qs) try{ for(int k=0;k<3;k++) s.executeQuery(q); long t=System.nanoTime(); ResultSet r=s.executeQuery(q); StringBuilder b=new StringBuilder(); while(r.next()) b.append(r.getString("NAME")).append(" | "); double ms=(System.nanoTime()-t)/1e6; r=s.executeQuery("EXPLAIN ANALYZE "+q); r.next(); String pl=r.getString(1).replaceAll("\\s+"," "); out(String.format("%.2f ms  %s%n     -> %s%n     plan %s",ms,q,b,pl.substring(pl.indexOf("FROM")))); }catch(Exception e){out("ERR "+q+" "+err(e));}
      // unique
      try{ s.execute("create table u(name varchar(40), k varchar(40) generated always as (one_spelling(name)) unique)"); s.execute("insert into u(name) values('أحمد')"); s.execute("insert into u(name) values('احمد')"); out("unique: both accepted"); }catch(Exception e){ out("unique: "+err(e)); }
      // full text on the key column
      try{ s.execute("CREATE ALIAS IF NOT EXISTS FT_INIT FOR 'org.h2.fulltext.FullText.init'"); s.execute("CALL FT_INIT()"); s.execute("CREATE TABLE notes(id INT PRIMARY KEY, body VARCHAR(500), body_key VARCHAR(500) GENERATED ALWAYS AS (one_spelling(body)))"); s.execute("CALL FT_CREATE_INDEX('PUBLIC','NOTES','BODY')");
        s.execute("insert into notes(id,body) values(1,'الشحن إلى القاهرة يوم الأحد')"); for(String w:new String[]{"القاهرة","القاهره","الاحد","الأحد","شحن"}) out("ft body "+w+" "+one(c,"select count(*) from ft_search(?,0,0)",w));
        s.execute("CREATE TABLE notes2(id INT PRIMARY KEY, body VARCHAR(500), body_key VARCHAR(500) GENERATED ALWAYS AS (one_spelling(body)))"); s.execute("CALL FT_CREATE_INDEX('PUBLIC','NOTES2','BODY_KEY')"); s.execute("CALL FT_DROP_INDEX('PUBLIC','NOTES')");
        s.execute("insert into notes2(id,body) values(1,'الشحن إلى القاهرة يوم الأحد')"); for(String w:new String[]{"القاهرة","القاهره","الاحد","الأحد","شحن"}) out("ft body_key "+w+" "+one(c,"select count(*) from ft_search(one_spelling(?),0,0)",w));
      }catch(Exception e){out("ERR ft "+err(e));}
    }catch(Exception e){out("ERR key "+err(e));}
    // file database: does the inline function survive a restart; script without charset
    try{ String u="jdbc:h2:./filedb"+System.nanoTime(); try(Connection c=DriverManager.getConnection(u,"sa","")){ c.createStatement().execute(read("alias.sql")); c.createStatement().execute("create table z(name varchar(40), k varchar(40) generated always as (one_spelling(name)))"); c.createStatement().execute("insert into z(name) values('أحمد')"); }
      try(Connection c=DriverManager.getConnection(u,"sa","")){ out("after reopening: "+one(c,"select count(*) from z where k = one_spelling('احمد')")); } }catch(Exception e){out("ERR reopen "+err(e));}
    try(Connection c=DriverManager.getConnection("jdbc:h2:mem:cs","sa","")){ Statement s=c.createStatement(); s.execute("RUNSCRIPT FROM 'names.sql'"); ResultSet r=s.executeQuery("select name from n"); r.next(); out("RUNSCRIPT without charset, UTF-8 file: "+r.getString(1).equals("أحمد")); s.execute("drop table n"); s.execute("RUNSCRIPT FROM 'names1256.sql' CHARSET 'windows-1256'"); r=s.executeQuery("select name from n"); r.next(); out("RUNSCRIPT windows-1256 file with CHARSET: "+r.getString(1).equals("أحمد"));
    }catch(Exception e){out("ERR cs "+err(e));}
  }
}
