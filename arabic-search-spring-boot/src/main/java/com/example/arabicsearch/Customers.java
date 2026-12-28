package com.example.arabicsearch;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface Customers extends JpaRepository<Customer, Long> {
  @Query("select c from Customer c where one_spelling(c.name) = one_spelling(:name)")
  List<Customer> findByAnySpelling(String name);

  List<Customer> findByName(String name);
}
