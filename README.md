# Sami General Trading - Business Management System

Phase 2: Foundation & User Management

## Tech Stack

- **Frontend:** React, TypeScript, Vite, Tailwind, shadcn/ui
- **Backend:** Node.js, Express, MySQL, Sequelize
- **Auth:** JWT, Bcrypt

## Quick Start

### 1. Database Setup

1. Install MySQL and create the database:

```bash
mysql -u root -p < database/schema.sql
mysql -u root -p < database/phase3_products.sql   # Phase 3: products & categories
mysql -u root -p < database/phase3_inventory.sql   # Phase 3: suppliers, product_stock
mysql -u root -p < database/phase4_sales.sql      # Phase 4: sales, sale_items
```

2. Copy backend env and configure:

```bash
cd backend
copy .env.example .env
# Edit .env: set DB_PASSWORD, JWT_SECRET
```

### 2. Backend

```bash
cd backend
npm install
npm run seed:admin   # Creates admin user (admin / Admin@123)
npm run dev
```

### 3. Frontend

```bash
cd frontend
npm install
# Optional: copy .env.example to .env.local, set VITE_API_URL
npm run dev
```

### 4. Login

- Open http://localhost:8080
- Login: `admin` / `Admin@123`
- Admin users can access User Management to add employees

## Project Structure

```
├── backend/          # Express API
├── frontend/         # React app
├── database/         # SQL schema
├── API_DOCS.md       # API reference
├── UI_FLOW.md        # Frontend flow
└── CHANGELOG.md      # Change history
```

## Roles

| Role            | Access                     |
| --------------- | -------------------------- |
| Admin           | User Management, all pages |
| Manager         | Reports, Suppliers         |
| Cashier         | Transactions               |
| Inventory Staff | Inventory                  |
| Accountant      | Expenses, Reports          |
