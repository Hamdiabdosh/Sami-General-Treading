-- Sami General Trading - Phase 5: Expenses Schema
-- Run after phase4_sales.sql

USE sami_trading;

CREATE TABLE IF NOT EXISTS expenses (
  id INT PRIMARY KEY AUTO_INCREMENT,
  category ENUM('Rent', 'Utility', 'Salary', 'Misc') NOT NULL,
  amount DECIMAL(12, 2) NOT NULL,
  date DATE NOT NULL,
  branch ENUM('Konel', 'Sabiyan') NOT NULL DEFAULT 'Konel',
  description TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_expenses_date (date),
  INDEX idx_expenses_branch (branch),
  INDEX idx_expenses_category (category)
);
