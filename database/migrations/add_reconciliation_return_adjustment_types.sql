-- Add reconciliation and return_to_supplier to stock_adjustments
-- Run: mysql -u root -p < database/migrations/add_reconciliation_return_adjustment_types.sql

USE sami_trading;

ALTER TABLE stock_adjustments
MODIFY COLUMN adjustment_type ENUM(
  'restock', 'damaged', 'expired', 'transfer_in', 'transfer_out',
  'reconciliation', 'return_to_supplier'
) NOT NULL;
