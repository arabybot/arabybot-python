package demo;
import jakarta.persistence.*;
@Entity @Table(name = "customers")
public class Customer {
  @Id @GeneratedValue(strategy = GenerationType.IDENTITY) Long id;
  String name;
  protected Customer() {}
  public Customer(String name) { this.name = name; }
  public String getName() { return name; }
}
