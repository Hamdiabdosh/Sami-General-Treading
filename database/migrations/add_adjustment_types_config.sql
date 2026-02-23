-- Add configurable adjustment types
-- Run after add_reconciliation_return_adjustment_types.sql

USE sami_trading;

CREATE TABLE IF NOT EXISTS adjustment_types (
  id INT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(50) NOT NULL UNIQUE,
  is_positive BOOLEAN DEFAULT FALSE,
  is_reconciliation BOOLEAN DEFAULT FALSE,
  is_system BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

INSERT INTO adjustment_types (name, is_positive, is_reconciliation, is_system) VALUES
  ('restock', TRUE, FALSE, TRUE),
  ('damaged', FALSE, FALSE, TRUE),
  ('expired', FALSE, FALSE, TRUE),
  ('transfer_in', TRUE, FALSE, TRUE),
  ('transfer_out', FALSE, FALSE, TRUE),
  ('reconciliation', FALSE, TRUE, TRUE),
  ('return_to_supplier', FALSE, FALSE, TRUE)
ON DUPLICATE KEY UPDATE name = VALUES(name);

-- Change ENUM to VARCHAR to allow configurable types
ALTER TABLE stock_adjustments MODIFY COLUMN adjustment_type VARCHAR(50) NOT NULL;
