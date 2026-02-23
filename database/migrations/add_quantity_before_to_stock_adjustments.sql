-- Store quantity_before for tamper-evident audit trail (examiner weakness #7)
-- Run: node scripts/runMigration.js ../database/migrations/add_quantity_before_to_stock_adjustments.sql

ALTER TABLE stock_adjustments ADD COLUMN quantity_before INT NULL AFTER quantity_change;
UPDATE stock_adjustments SET quantity_before = quantity_after - quantity_change WHERE quantity_before IS NULL;
ALTER TABLE stock_adjustments MODIFY COLUMN quantity_before INT NOT NULL;
