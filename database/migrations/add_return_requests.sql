-- Return requests: Cashier requests return, Manager approves in their account
-- Run: node scripts/runMigration.js ../database/migrations/add_return_requests.sql

-- Add return_request type and sale_id to notifications
ALTER TABLE notifications MODIFY COLUMN type ENUM('low_stock', 'out_of_stock', 'return_request') NOT NULL;
ALTER TABLE notifications ADD COLUMN sale_id INT NULL AFTER product_id;
ALTER TABLE notifications ADD INDEX idx_notifications_sale (sale_id);
ALTER TABLE notifications ADD CONSTRAINT fk_notifications_sale FOREIGN KEY (sale_id) REFERENCES sales(id) ON DELETE CASCADE;

-- Return requests table
CREATE TABLE IF NOT EXISTS return_requests (
  id INT PRIMARY KEY AUTO_INCREMENT,
  sale_id INT NOT NULL,
  requested_by INT NOT NULL,
  requested_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  status ENUM('pending', 'approved', 'rejected') DEFAULT 'pending',
  approved_by INT NULL,
  approved_at TIMESTAMP NULL,
  FOREIGN KEY (sale_id) REFERENCES sales(id) ON DELETE CASCADE,
  FOREIGN KEY (requested_by) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (approved_by) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_return_requests_sale (sale_id),
  INDEX idx_return_requests_status (status),
  INDEX idx_return_requests_requested (requested_at)
);
