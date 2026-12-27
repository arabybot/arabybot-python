CREATE TABLE products (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  price DECIMAL(10,2) NOT NULL,
  stock INT NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE customers (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  city VARCHAR(60) NOT NULL,
  email VARCHAR(190) NOT NULL UNIQUE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE orders (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  customer_id INT UNSIGNED NOT NULL,
  product_id INT UNSIGNED NOT NULL,
  quantity INT NOT NULL DEFAULT 1,
  status ENUM('new','paid','shipped','cancelled') NOT NULL DEFAULT 'new',
  ordered_at DATE NOT NULL,
  CONSTRAINT fk_customer FOREIGN KEY (customer_id) REFERENCES customers(id),
  CONSTRAINT fk_product FOREIGN KEY (product_id) REFERENCES products(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
INSERT INTO products (name,price,stock,created_at) VALUES
('قهوة عربية محمصة 250 جم',180.00,40,'2026-11-02 10:15:00'),('تمر سكري فاخر 1 كجم',220.00,25,'2026-11-04 12:00:00'),('دلة نحاس صغيرة',950.00,6,'2026-11-09 09:30:00'),('فناجين قهوة، طقم 6',310.00,14,'2026-11-15 17:45:00'),('هيل حب 100 جم',95.00,0,'2026-12-01 08:20:00');
INSERT INTO customers (name,city,email) VALUES
('سارة محمود','القاهرة','sara@example.com'),('خالد العتيبي','الرياض','khaled@example.com'),('منى الحسن','عمّان','mona@example.com'),('يوسف بن علي','تونس','youssef@example.com');
INSERT INTO orders (customer_id,product_id,quantity,status,ordered_at) VALUES
(1,1,2,'paid','2026-12-18'),(2,3,1,'shipped','2026-12-19'),(2,2,3,'new','2026-12-22'),(3,4,1,'paid','2026-12-23'),(4,1,1,'cancelled','2026-12-24'),(1,5,2,'new','2026-12-26');
