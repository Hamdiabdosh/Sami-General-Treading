-- Override token replay protection (examiner weakness #4)
-- Run: node scripts/runMigration.js ../database/migrations/add_override_token_used.sql

CREATE TABLE IF NOT EXISTS override_token_used (
  jti VARCHAR(64) PRIMARY KEY,
  used_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_used_at (used_at)
);
