-- Add partially_returned status to sales for UI clarity (examiner weakness #1)
-- Run: node scripts/runMigration.js ../database/migrations/add_partially_returned_status.sql

ALTER TABLE sales MODIFY COLUMN status ENUM('completed', 'partially_returned', 'returned') DEFAULT 'completed';
