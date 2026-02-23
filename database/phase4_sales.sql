-- Phase 4: Sales Management Module
-- Run after phase3_inventory.sql
-- Sales and Sale_Items for POS, real-time stock depletion

USE sami_trading;

-- Sales: overall transaction (total, date, branch, payment, cashier)
CREATE TABLE IF NOT EXISTS sales (
  id INT PRIMARY KEY AUTO_INCREMENT,
  branch ENUM('Konel', 'Sabiyan') NOT NULL,
  payment_method ENUM('Cash', 'Bank Transfer', 'Mobile Agent') NOT NULL DEFAULT 'Cash',
  total_amount DECIMAL(12, 2) NOT NULL DEFAULT 0,
  cashier_id INT,
  status ENUM('completed', 'returned') DEFAULT 'completed',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (cashier_id) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_branch (branch),
  INDEX idx_created (created_at),
  INDEX idx_status (status)
);

-- Sale_Items: individual products in each sale
CREATE TABLE IF NOT EXISTS sale_items (
  id INT PRIMARY KEY AUTO_INCREMENT,
  sale_id INT NOT NULL,
  product_id INT NOT NULL,
  quantity INT NOT NULL,
  unit_price DECIMAL(12, 2) NOT NULL,
  subtotal DECIMAL(12, 2) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (sale_id) REFERENCES sales(id) ON DELETE CASCADE,
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE RESTRICT,
  INDEX idx_sale (sale_id),
  INDEX idx_product (product_id)
);
