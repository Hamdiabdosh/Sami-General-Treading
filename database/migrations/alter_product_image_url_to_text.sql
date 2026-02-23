-- Support data URLs for product images (longer than 500 chars)
-- Run: node scripts/runMigration.js ../database/migrations/alter_product_image_url_to_text.sql

USE sami_trading;

ALTER TABLE products MODIFY COLUMN image_url TEXT NULL;
