-- Authorization logs for manager-approved actions (e.g. sales returns)
-- Run: node scripts/runMigration.js ../database/migrations/add_authorization_logs.sql

CREATE TABLE IF NOT EXISTS authorization_logs (
  id INT PRIMARY KEY AUTO_INCREMENT,
  action VARCHAR(100) NOT NULL,
  user_id INT NOT NULL,
  username VARCHAR(100) NOT NULL,
  resource_type VARCHAR(50) NULL,
  resource_id INT NULL,
  details JSON NULL,
  ip_address VARCHAR(45) NULL,
  user_agent VARCHAR(500) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_auth_logs_action (action),
  INDEX idx_auth_logs_user (user_id),
  INDEX idx_auth_logs_created (created_at)
);
