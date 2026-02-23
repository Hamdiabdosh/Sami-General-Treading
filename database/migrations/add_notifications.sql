-- Notifications table for stock alerts (low_stock, out_of_stock)
-- Run: node scripts/runMigration.js ../../database/migrations/add_notifications.sql

USE sami_trading;

CREATE TABLE IF NOT EXISTS notifications (
  id INT PRIMARY KEY AUTO_INCREMENT,
  type ENUM('low_stock', 'out_of_stock') NOT NULL,
  message VARCHAR(500) NOT NULL,
  branch ENUM('Konel', 'Sabiyan') NOT NULL,
  role_id INT NOT NULL,
  product_id INT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE,
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL,
  INDEX idx_notifications_branch_role (branch, role_id),
  INDEX idx_notifications_created (created_at)
);

-- Tracks which user has read which notification (per-user read state)
CREATE TABLE IF NOT EXISTS notification_reads (
  id INT PRIMARY KEY AUTO_INCREMENT,
  user_id INT NOT NULL,
  notification_id INT NOT NULL,
  read_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uk_user_notification (user_id, notification_id),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (notification_id) REFERENCES notifications(id) ON DELETE CASCADE,
  INDEX idx_notification_reads_user (user_id)
);
