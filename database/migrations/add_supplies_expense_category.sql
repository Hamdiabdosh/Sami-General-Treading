-- Add Supplies as a default expense category
-- Run after add_expense_categories_config.sql

USE sami_trading;

INSERT INTO expense_categories (name, is_system, sort_order) VALUES
  ('Supplies', TRUE, 5)
ON DUPLICATE KEY UPDATE name = VALUES(name);
