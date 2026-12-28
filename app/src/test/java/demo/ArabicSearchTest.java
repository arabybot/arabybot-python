package demo;
import static org.assertj.core.api.Assertions.assertThat;
import java.util.List;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
@SpringBootTest
class ArabicSearchTest {
  @Autowired Customers customers; @Autowired JdbcTemplate db;
  @BeforeEach void names() { customers.deleteAll(); for (String n : List.of("أحمد فؤاد", "احمد فواد", "أَحمد فُؤاد", "حسن علي", "حسين على")) customers.save(new Customer(n)); }
  @Test void product() throws Exception { try (var c = db.getDataSource().getConnection()) { System.out.println("RAN ON " + c.getMetaData().getDatabaseProductName() + " " + c.getMetaData().getDatabaseProductVersion()); } }
  @Test void findsEverySpelling() { assertThat(customers.findByAnySpelling("احمد فؤاد")).hasSize(3); assertThat(customers.findByAnySpelling("حسين علي")).hasSize(1); }
  @Test void viaFunction() { assertThat(customers.findByFunction("احمد فؤاد")).hasSize(3); }
  @Test void nativeQuery() { assertThat(customers.findNative("احمد فؤاد")).hasSize(3); }
  @Test void plainFindsNone() { assertThat(customers.findByName("احمد فؤاد")).isEmpty(); }
  @Test void sameKey() { String all = "أإآٱىیئؤةک٠١٢٣٤٥٦٧٨٩ مُحَمَّد محـــمد Ahmed ، ؟ ٪ پچژگ ۰۱۲ شيء ً ٌ ٍ ٰ"; String k = db.queryForObject("select one_spelling(cast(? as varchar(200)))", String.class, all);
    StringBuilder b = new StringBuilder(); k.chars().forEach(c -> b.append(String.format("%04x ", c))); System.out.println("KEY " + b); }
}
