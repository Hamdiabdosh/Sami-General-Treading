-- Add configurable expense categories
-- Run after phase5_expenses.sql

USE sami_trading;

CREATE TABLE IF NOT EXISTS expense_categories (
  id INT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(100) NOT NULL UNIQUE,
  is_system BOOLEAN DEFAULT FALSE,
  sort_order INT DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

INSERT INTO expense_categories (name, is_system, sort_order) VALUES
  ('Rent', TRUE, 1),
  ('Utility', TRUE, 2),
  ('Salary', TRUE, 3),
  ('Misc', TRUE, 4)
ON DUPLICATE KEY UPDATE name = VALUES(name);

-- Add category_id to expenses, migrate data, then switch
ALTER TABLE expenses ADD COLUMN category_id INT NULL AFTER id;
UPDATE expenses e
JOIN expense_categories ec ON ec.name = e.category
SET e.category_id = ec.id;
ALTER TABLE expenses MODIFY COLUMN category_id INT NOT NULL;
ALTER TABLE expenses DROP COLUMN category;
ALTER TABLE expenses ADD CONSTRAINT fk_expenses_category
  FOREIGN KEY (category_id) REFERENCES expense_categories(id) ON DELETE RESTRICT;
CREATE INDEX idx_expenses_category_id ON expenses(category_id);
