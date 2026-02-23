-- Phase 3: Inventory Management - Full Schema
-- Run after schema.sql and phase3_products.sql
-- Expands database for suppliers, product_stock (per-branch), and pricing

USE sami_trading;

-- Suppliers table (Manager: contact details for replenishment)
CREATE TABLE IF NOT EXISTS suppliers (
  id INT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(255) NOT NULL,
  phone VARCHAR(50),
  email VARCHAR(255),
  address TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_name (name)
);

-- Add retail_price and wholesale_price to products
-- (Skip if already added. unit_price = retail; add wholesale_price.)
ALTER TABLE products ADD COLUMN retail_price DECIMAL(12, 2) DEFAULT 0 AFTER cost_price;
ALTER TABLE products ADD COLUMN wholesale_price DECIMAL(12, 2) DEFAULT 0 AFTER retail_price;

-- Product_Stock: quantity per product per branch + low_threshold for alerts
CREATE TABLE IF NOT EXISTS product_stock (
  id INT PRIMARY KEY AUTO_INCREMENT,
  product_id INT NOT NULL,
  branch ENUM('Konel', 'Sabiyan') NOT NULL,
  quantity INT DEFAULT 0,
  low_threshold INT DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uk_product_branch (product_id, branch),
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
  INDEX idx_branch (branch),
  INDEX idx_quantity (quantity),
  INDEX idx_low_threshold (low_threshold)
);

-- Stock adjustments log (for audit: restock, damaged/expired)
CREATE TABLE IF NOT EXISTS stock_adjustments (
  id INT PRIMARY KEY AUTO_INCREMENT,
  product_id INT NOT NULL,
  branch ENUM('Konel', 'Sabiyan') NOT NULL,
  adjustment_type ENUM('restock', 'damaged', 'expired', 'transfer_in', 'transfer_out') NOT NULL,
  quantity_change INT NOT NULL,
  quantity_after INT NOT NULL,
  reason TEXT,
  adjusted_by INT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
  FOREIGN KEY (adjusted_by) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_product_branch (product_id, branch),
  INDEX idx_created (created_at)
);
