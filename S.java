import java.sql.*; import org.springframework.core.io.*; import org.springframework.jdbc.datasource.init.*;
public class S { public static void main(String[] a) throws Exception {
  System.out.println("java "+System.getProperty("java.version")+" charset "+java.nio.charset.Charset.defaultCharset());
  for (String enc : new String[]{null,"UTF-8"}) try (Connection c = DriverManager.getConnection("jdbc:h2:mem:s"+enc,"sa","")) {
    ResourceDatabasePopulator p = new ResourceDatabasePopulator(new FileSystemResource("names.sql"), new FileSystemResource("alias.sql")); if (enc != null) p.setSqlScriptEncoding(enc); p.populate(c);
    ResultSet r = c.createStatement().executeQuery("select name, case when name = U&'\\0623\\062D\\0645\\062F' then 1 else 0 end, case when one_spelling(name) = U&'\\0627\\062D\\0645\\062F' then 1 else 0 end from n"); r.next();
    System.out.println("encoding "+enc+": name stored right "+r.getInt(2)+", one_spelling works "+r.getInt(3));
  } catch (Exception e) { System.out.println("encoding "+enc+": "+String.valueOf(e).split("\n")[0]+" / "+(e.getCause()==null?"":e.getCause().getMessage().split("\n")[0])); } } }
