-- Add image_url column to products table
-- Run: node scripts/runMigration.js ../database/migrations/add_product_image_url.sql

USE sami_trading;

ALTER TABLE products ADD COLUMN image_url VARCHAR(500) NULL AFTER description;
