-- Add supplier lead time and product-supplier linkage
-- Run after phase3_inventory.sql

USE sami_trading;

-- Add lead_time_days to suppliers (average days from order to delivery)
ALTER TABLE suppliers ADD COLUMN lead_time_days INT NULL AFTER address;

-- Add supplier_id to products (optional FK to suppliers)
ALTER TABLE products ADD COLUMN supplier_id INT NULL AFTER category_id;
ALTER TABLE products ADD CONSTRAINT fk_products_supplier
  FOREIGN KEY (supplier_id) REFERENCES suppliers(id) ON DELETE SET NULL;
CREATE INDEX idx_products_supplier ON products(supplier_id);
