-- Add phone and profile_image_url to users table
-- Run: node scripts/runMigration.js ../database/migrations/add_user_profile_fields.sql

ALTER TABLE users ADD COLUMN phone VARCHAR(50) NULL AFTER last_name;
ALTER TABLE users ADD COLUMN profile_image_url VARCHAR(500) NULL AFTER phone;
