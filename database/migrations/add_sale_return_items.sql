-- Partial Returns Support (sale_return_items)
-- Run after: add_return_requests.sql
-- Usage: node backend/scripts/runMigration.js database/migrations/add_sale_return_items.sql

CREATE TABLE IF NOT EXISTS sale_return_items (
  id INT PRIMARY KEY AUTO_INCREMENT,
  sale_id INT NOT NULL,
  sale_item_id INT NOT NULL,
  product_id INT NOT NULL,
  quantity_returned INT NOT NULL,
  unit_price DECIMAL(12, 2) NOT NULL,
  subtotal_refunded DECIMAL(12, 2) NOT NULL,
  return_request_id INT NULL,
  status ENUM('pending', 'approved', 'rejected') DEFAULT 'pending',
  approved_by INT NULL,
  approved_at TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (sale_id) REFERENCES sales(id) ON DELETE CASCADE,
  FOREIGN KEY (sale_item_id) REFERENCES sale_items(id) ON DELETE CASCADE,
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE RESTRICT,
  FOREIGN KEY (return_request_id) REFERENCES return_requests(id) ON DELETE SET NULL,
  FOREIGN KEY (approved_by) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_sri_sale (sale_id),
  INDEX idx_sri_request (return_request_id),
  CONSTRAINT chk_qty_returned CHECK (quantity_returned > 0)
);
