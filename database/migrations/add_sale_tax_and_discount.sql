-- Add tax and discount columns to sales table
-- Run: node scripts/runMigration.js ../database/migrations/add_sale_tax_and_discount.sql

USE sami_trading;

ALTER TABLE sales ADD COLUMN subtotal_amount DECIMAL(12, 2) NOT NULL DEFAULT 0 AFTER total_amount;
ALTER TABLE sales ADD COLUMN discount_amount DECIMAL(12, 2) NOT NULL DEFAULT 0 AFTER subtotal_amount;
ALTER TABLE sales ADD COLUMN tax_amount DECIMAL(12, 2) NOT NULL DEFAULT 0 AFTER discount_amount;
