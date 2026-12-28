package com.example.arabicsearch;
import org.junit.jupiter.api.Test; import org.springframework.beans.factory.annotation.Autowired; import org.springframework.boot.test.context.SpringBootTest; import org.springframework.jdbc.core.JdbcTemplate;
@SpringBootTest class DataSqlTest { @Autowired JdbcTemplate db; @Test void t() { String n = db.queryForObject("select name from customers", String.class); System.out.println("DATA.SQL charset " + java.nio.charset.Charset.defaultCharset() + " right=" + n.equals("\u0623\u062d\u0645\u062f") + " length " + n.length()); } }
