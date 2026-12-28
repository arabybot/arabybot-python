package demo;
import java.util.List;
import org.springframework.data.jpa.repository.*;
public interface Customers extends JpaRepository<Customer, Long> {
  @Query("select c from Customer c where one_spelling(c.name) = one_spelling(:name)")
  List<Customer> findByAnySpelling(String name);
  @Query("select c from Customer c where function('one_spelling', c.name) = function('one_spelling', :name)")
  List<Customer> findByFunction(@org.springframework.data.repository.query.Param("name") String name);
  @NativeQuery("SELECT * FROM customers WHERE one_spelling(name) = one_spelling(:name)")
  List<Customer> findNative(@org.springframework.data.repository.query.Param("name") String name);
  List<Customer> findByName(String name);
}
