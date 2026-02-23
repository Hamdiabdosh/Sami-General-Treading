-- Rename Admin role to System Admin
-- Run this for existing deployments that already have the roles table populated

USE sami_trading;

UPDATE roles SET name = 'System Admin' WHERE name = 'Admin';
