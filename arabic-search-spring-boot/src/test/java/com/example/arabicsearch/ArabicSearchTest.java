package com.example.arabicsearch;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

@SpringBootTest
class ArabicSearchTest {
  @Autowired Customers customers;

  @BeforeEach
  void names() {
    customers.deleteAll();
    for (String n : List.of("أحمد فؤاد", "احمد فواد", "أَحمد فُؤاد", "حسن علي", "حسين على"))
      customers.save(new Customer(n));
  }

  @Test
  void findsEverySpelling() {
    assertThat(customers.findByAnySpelling("احمد فؤاد")).hasSize(3);
    assertThat(customers.findByAnySpelling("حسين علي")).hasSize(1);
  }

  @Test
  void plainComparisonFindsNone() {
    assertThat(customers.findByName("احمد فؤاد")).isEmpty();
  }
}
