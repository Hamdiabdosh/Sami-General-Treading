-- Security: Audit logs for security events
-- Run: mysql -u root -p sami_trading < database/migrations/security_add_audit_logs.sql

USE sami_trading;

CREATE TABLE IF NOT EXISTS audit_logs (
  id INT PRIMARY KEY AUTO_INCREMENT,
  action VARCHAR(50) NOT NULL,
  user_id INT NULL,
  username VARCHAR(100) NULL,
  ip_address VARCHAR(45) NULL,
  user_agent TEXT NULL,
  resource_type VARCHAR(50) NULL,
  resource_id INT NULL,
  details JSON NULL,
  success BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_action (action),
  INDEX idx_user_id (user_id),
  INDEX idx_created (created_at)
);
