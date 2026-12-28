import java.sql.*; import java.util.*;
public class T {
  static String[][] PAIRS={{"أحمد","احمد","hamza above"},{"إيمان","ايمان","hamza below"},{"آمال","امال","madda"},{"فاطمة","فاطمه","teh marbuta"},{"مصطفى","مصطفي","alef maksura"},{"مؤمن","مومن","hamza on waw"},{"رائد","رايد","hamza on yeh"},{"مُحَمَّد","محمد","vowel marks"},{"محـــمد","محمد","tatweel"},{"٢٠٢٦","2026","digits"},{"سامي","سامى","yeh at the end"},{"یاسر","ياسر","Persian yeh"}};
  static void t(String url,String label) throws Exception {
    System.out.println("== "+label+" | "+url);
    try(Connection c=DriverManager.getConnection(url,"sa","")){ Statement s=c.createStatement();
      s.execute("create table p(id int auto_increment primary key, name varchar(80))"); 
      for(String[] p:PAIRS){ PreparedStatement q=c.prepareStatement("insert into p(name) values(?)"); q.setString(1,p[0]); q.execute(); }
      for(String[] p:PAIRS){ StringBuilder b=new StringBuilder();
        for(String w:new String[]{"name = ?","name like ?","name in (?)"}){ PreparedStatement q=c.prepareStatement("select count(*) from p where "+w); q.setString(1,p[1]); ResultSet r=q.executeQuery(); r.next(); b.append(r.getInt(1)>0?" Y":" -"); }
        PreparedStatement q=c.prepareStatement("select count(*) from p where name like ?"); q.setString(1,"%"+p[1].substring(1)+"%"); ResultSet r=q.executeQuery(); r.next(); b.append(r.getInt(1)>0?" Y":" -");
        System.out.println(String.format("%-16s = LIKE IN LIKE%%: %s",p[2],b)); }
      ResultSet r=s.executeQuery("select version() v"); r.next(); System.out.println("h2 "+r.getString(1));
    } catch(Exception e){ System.out.println("ERR "+e.getMessage().split("\n")[0]); }
  }
  static void order(String url,String label) throws Exception {
    try(Connection c=DriverManager.getConnection(url,"sa","")){ Statement s=c.createStatement(); s.execute("create table o(name varchar(40))");
      for(String n:new String[]{"يوسف","إبراهيم","أحمد","باسم","آدم","اسماء","گلنار","پرویز","ئاراس","هند","ةتت","وليد","مؤمن","منى","سعاد","ژاله"}){PreparedStatement q=c.prepareStatement("insert into o values(?)");q.setString(1,n);q.execute();}
      ResultSet r=s.executeQuery("select name from o order by name"); StringBuilder b=new StringBuilder(); while(r.next()) b.append(r.getString(1)).append(" | "); System.out.println("order "+label+": "+b);
    } catch(Exception e){ System.out.println("ERR order "+label+" "+e.getMessage().split("\n")[0]); }
  }
  public static void main(String[] a) throws Exception {
    boolean icu=false; try{Class.forName("com.ibm.icu.text.Collator");icu=true;}catch(Throwable x){}
    System.out.println("java "+System.getProperty("java.version")+" icu4j on classpath: "+icu);
    int n=0;
    for(String col:new String[]{"","ar STRENGTH PRIMARY","ar STRENGTH SECONDARY","ENGLISH STRENGTH PRIMARY","ICU4J_ar STRENGTH PRIMARY","ICU4J_ar STRENGTH SECONDARY","DEFAULT_ar STRENGTH PRIMARY"}){ n++;
      String u="jdbc:h2:mem:t"+n+(icu?"i":"")+(col.isEmpty()?"":";COLLATION='"+col+"'"); t(u,col.isEmpty()?"no collation":col); order(u.replace("mem:t","mem:o"),col.isEmpty()?"no collation":col); }
    t("jdbc:h2:mem:my;MODE=MySQL;DATABASE_TO_LOWER=TRUE;CASE_INSENSITIVE_IDENTIFIERS=TRUE","MODE=MySQL"); t("jdbc:h2:mem:pg;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE","MODE=PostgreSQL"); t("jdbc:h2:mem:ms;MODE=MSSQLServer","MODE=MSSQLServer");
    // expression column
    String KEY="translate(regexp_replace(name,'[\\u0640\\u064B-\\u065F\\u0670]',''),'أإآٱىیئؤةک٠١٢٣٤٥٦٧٨٩','اااايييوهك0123456789')";
    try(Connection c=DriverManager.getConnection("jdbc:h2:mem:key","sa","")){ Statement s=c.createStatement();
      s.execute("create table p(id int auto_increment primary key, name varchar(80), name_key varchar(80) generated always as ("+KEY+"))"); 
      for(String[] p:PAIRS){ PreparedStatement q=c.prepareStatement("insert into p(name) values(?)"); q.setString(1,p[0]); q.execute(); }
      s.execute("create index p_key on p(name_key)");
      for(String[] p:PAIRS){ PreparedStatement q=c.prepareStatement("select count(*) from p where name_key = "+KEY.replace("name,","?,")); q.setString(1,p[1]); ResultSet r=q.executeQuery(); r.next(); 
        PreparedStatement q2=c.prepareStatement("select count(*) from p where name_key like "+KEY.replace("name,","cast(? as varchar),")+" || '%'"); q2.setString(1,p[1].substring(0,3)); ResultSet r2=q2.executeQuery(); r2.next();
        System.out.println(String.format("key %-16s = %s  prefix %s",p[2],r.getInt(1)>0?"Y":"-",r2.getInt(1)>0?"Y":"-")); }
      ResultSet r=s.executeQuery("select name,name_key from p"); while(r.next()) System.out.println("   "+r.getString(1)+" -> "+r.getString(2));
      s.execute("insert into p(name) select 'اسم ' || x from system_range(1,200000)"); s.execute("analyze");
      r=s.executeQuery("explain analyze select * from p where name_key = "+KEY.replace("name,","'أحمد',")); r.next(); System.out.println("PLAN eq "+r.getString(1).replace("\n"," "));
      r=s.executeQuery("explain analyze select * from p where name_key like "+KEY.replace("name,","'أحم',")+" || '%'"); r.next(); System.out.println("PLAN prefix "+r.getString(1).replace("\n"," "));
      for(String w:new String[]{"name_key = "+KEY.replace("name,","'أحمد',"),KEY+" = "+KEY.replace("name,","'أحمد',")}){ long t=System.nanoTime(); r=s.executeQuery("select count(*) from p where "+w); r.next(); System.out.println("ms "+(System.nanoTime()-t)/1000000.0+" rows "+r.getInt(1)+(w.startsWith("name_key")?" column with index":" function on every row")); }
      // unique
      try{ s.execute("create table u(name varchar(40), k varchar(40) generated always as ("+KEY+") unique)"); s.execute("insert into u(name) values('أحمد')"); s.execute("insert into u(name) values('احمد')"); System.out.println("unique: both accepted"); }catch(Exception e){System.out.println("unique key refuses the second: "+e.getMessage().split("\n")[0]);}
    } catch(Exception e){ System.out.println("ERR key "+e.getMessage()); }
    // collation + unique + index
    try(Connection c=DriverManager.getConnection("jdbc:h2:mem:cu"+(icu?"i":"")+";COLLATION='"+(icu?"ICU4J_":"DEFAULT_")+"ar STRENGTH PRIMARY'","sa","")){ Statement s=c.createStatement(); s.execute("create table u(name varchar(40) primary key)"); s.execute("insert into u values('أحمد')"); s.execute("insert into u values('احمد')"); System.out.println("collation unique: both accepted"); }catch(Exception e){System.out.println("collation unique refuses the second: "+e.getMessage().split("\n")[0]);}
    // native full text
    try(Connection c=DriverManager.getConnection("jdbc:h2:mem:ft","sa","")){ Statement s=c.createStatement(); s.execute("create alias if not exists ft_init for 'org.h2.fulltext.FullText.init'"); s.execute("call ft_init()"); s.execute("create table d(id int primary key, body varchar(200))"); s.execute("insert into d values(1,'الشحن إلى القاهرة خلال يومين'),(2,'سياسة الاسترجاع والاستبدال'),(3,'مواعيد العمل من الأحد')"); s.execute("call ft_create_index('PUBLIC','D',null)");
      for(String w:new String[]{"القاهرة","القاهره","الاحد","الأحد","الشحن","شحن","استرجاع"}){ PreparedStatement q=c.prepareStatement("select count(*) from ft_search(?,0,0)"); q.setString(1,w); ResultSet r=q.executeQuery(); r.next(); System.out.println("fulltext native "+w+" "+r.getInt(1)); }
    } catch(Exception e){ System.out.println("ERR ft "+e.getMessage()); }
    try{ Class.forName("org.apache.lucene.index.IndexWriter"); try(Connection c=DriverManager.getConnection("jdbc:h2:mem:fl","sa","")){ Statement s=c.createStatement(); s.execute("create alias if not exists ftl_init for 'org.h2.fulltext.FullTextLucene.init'"); s.execute("call ftl_init()"); s.execute("create table d(id int primary key, body varchar(200))"); s.execute("insert into d values(1,'الشحن إلى القاهرة خلال يومين'),(2,'سياسة الاسترجاع والاستبدال'),(3,'مواعيد العمل من الأحد')"); s.execute("call ftl_create_index('PUBLIC','D',null)");
      for(String w:new String[]{"القاهرة","القاهره","الاحد","الأحد","الشحن","شحن","استرجاع"}){ PreparedStatement q=c.prepareStatement("select count(*) from ftl_search(?,0,0)"); q.setString(1,w); ResultSet r=q.executeQuery(); r.next(); System.out.println("fulltext lucene "+w+" "+r.getInt(1)); } } catch(Exception e){ System.out.println("ERR ftl "+e.getMessage()); } }catch(ClassNotFoundException x){ System.out.println("no lucene"); }
  }
}
