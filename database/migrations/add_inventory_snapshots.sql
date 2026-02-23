-- Add inventory_snapshots table for historical inventory value tracking
-- Required for trend analysis and inventory turnover calculations

USE sami_trading;

CREATE TABLE IF NOT EXISTS inventory_snapshots (
  id INT PRIMARY KEY AUTO_INCREMENT,
  snapshot_date DATE NOT NULL,
  branch ENUM('Konel', 'Sabiyan') NOT NULL,
  total_value DECIMAL(14, 2) NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uk_date_branch (snapshot_date, branch),
  INDEX idx_snapshot_date (snapshot_date)
);
