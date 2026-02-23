-- Security: Account lockout after failed login attempts
-- Run: mysql -u root -p sami_trading < database/migrations/security_add_lockout.sql

USE sami_trading;

ALTER TABLE users ADD COLUMN failed_login_attempts INT DEFAULT 0;
ALTER TABLE users ADD COLUMN locked_until DATETIME NULL;
