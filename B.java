import java.sql.*; import java.nio.file.*;
public class B {
  static String read(String f) throws Exception { return new String(Files.readAllBytes(Paths.get(f)),"UTF-8"); }
  public static void main(String[] a) throws Exception {
    System.out.println("java "+System.getProperty("java.version")+" compiler: "+(ModuleLayer.boot().findModule("java.compiler").isPresent() && ModuleLayer.boot().findModule("jdk.compiler").isPresent()));
    try(Connection c=DriverManager.getConnection("jdbc:h2:mem:b;OPTIMIZE_REUSE_RESULTS=0","sa","")){ Statement s=c.createStatement();
      s.execute("RUNSCRIPT FROM 'key.sql' CHARSET 'UTF-8'"); System.out.println("key.sql ran");
      s.execute("insert into customers(name) values('أحمد فؤاد'),('احمد فواد'),('أَحمد فُؤاد'),('حسن علي')"); s.execute("insert into customers(name) select 'اسم ' || x from system_range(1,200000)"); s.execute("analyze");
      boolean al=true; try{ s.execute(read("alias.sql")); System.out.println("alias.sql ran"); }catch(Exception e){ al=false; System.out.println("alias.sql: "+e.getMessage().split("\n")[0]); }
      if(!al) { ResultSet r=s.executeQuery("select count(*) from customers where name_key='احمد فواد'"); r.next(); System.out.println("key column without a compiler: "+r.getInt(1)); return; }
      String[] qs={"SELECT * FROM customers WHERE name_key = one_spelling('احمد فؤاد')","SELECT * FROM customers WHERE name_key LIKE one_spelling('احمد') || '%'","SELECT * FROM customers WHERE one_spelling(name) = one_spelling('احمد فؤاد')","SELECT * FROM customers WHERE name_key LIKE '%' || one_spelling('فؤاد') || '%'","SELECT * FROM customers WHERE name = 'أحمد فؤاد'"};
      for(int round=0;round<2;round++) for(String q:qs){ double[] m=new double[21]; int n=0; for(int k=0;k<21;k++){ long t=System.nanoTime(); ResultSet r=s.executeQuery(q); n=0; while(r.next()) n++; m[k]=(System.nanoTime()-t)/1e6; } double first=m[0]; java.util.Arrays.sort(m); if(round==1||true) System.out.println(String.format("round %d first %.2f median %.2f max %.2f ms rows %d  %s",round,first,m[10],m[20],n,q)); }
    } } }
