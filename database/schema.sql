-- Sami General Trading - Phase 2: Users & Roles Schema
-- Run this script to create the initial database structure

CREATE DATABASE IF NOT EXISTS sami_trading;
USE sami_trading;

-- Roles table (RBAC: System Admin, Manager, Cashier, Inventory Staff, Accountant)
CREATE TABLE IF NOT EXISTS roles (
  id INT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(50) NOT NULL UNIQUE,
  description VARCHAR(255),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Users table (many-to-one with Roles)
CREATE TABLE IF NOT EXISTS users (
  id INT PRIMARY KEY AUTO_INCREMENT,
  role_id INT NOT NULL,
  username VARCHAR(100) NOT NULL UNIQUE,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  first_name VARCHAR(100) NOT NULL,
  last_name VARCHAR(100) NOT NULL,
  branch ENUM('Konel', 'Sabiyan') DEFAULT 'Konel',
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE RESTRICT,
  INDEX idx_username (username),
  INDEX idx_email (email),
  INDEX idx_role_id (role_id)
);

-- Seed default roles
INSERT INTO roles (name, description) VALUES
  ('System Admin', 'Technical control. Manages user accounts, roles, and system backups.'),
  ('Manager', 'Business control. Views all reports (Sales, Inventory, Finance) and manages Suppliers.'),
  ('Cashier', 'Records sales and prints receipts.'),
  ('Inventory Staff', 'Manages product registration and stock updates.'),
  ('Accountant', 'Records business expenses and views financial summaries.')
ON DUPLICATE KEY UPDATE description = VALUES(description);
