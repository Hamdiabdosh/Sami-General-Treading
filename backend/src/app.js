import express from "express";
import cors from "cors";
import dotenv from "dotenv";

import { globalLimiter } from "./middleware/rateLimit.js";
import authRoutes from "./routes/auth.js";
import adminRoutes from "./routes/admin.js";
import suppliersRoutes from "./routes/suppliers.js";
import productsRoutes from "./routes/products.js";
import inventoryRoutes from "./routes/inventory.js";
import salesRoutes from "./routes/sales.js";
import expensesRoutes from "./routes/expenses.js";
import reportsRoutes from "./routes/reports.js";
import purchaseOrdersRoutes from "./routes/purchaseOrders.js";
import notificationsRoutes from "./routes/notifications.js";

dotenv.config();

// CORS: allow comma-separated origins (e.g. FRONTEND_URL=http://localhost:8080,http://localhost:8081)
const FRONTEND_URL = process.env.FRONTEND_URL || "http://localhost:8080";
const CORS_ORIGINS = FRONTEND_URL.includes(",")
  ? FRONTEND_URL.split(",").map((s) => s.trim())
  : [FRONTEND_URL];
// Always allow 8081 when Vite falls back if 8080 is in use (e.g. Playwright or another dev server)
if (!CORS_ORIGINS.includes("http://localhost:8081")) {
  CORS_ORIGINS.push("http://localhost:8081");
}

const app = express();

app.use(cors({ origin: CORS_ORIGINS, credentials: true }));
app.use(express.json());
app.use(globalLimiter);

// Health check
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", message: "Sami Trading API is running" });
});

// Routes
app.use("/api/auth", authRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/suppliers", suppliersRoutes);
app.use("/api/products", productsRoutes);
app.use("/api/inventory", inventoryRoutes);
app.use("/api/sales", salesRoutes);
app.use("/api/expenses", expensesRoutes);
app.use("/api/reports", reportsRoutes);
app.use("/api/purchase-orders", purchaseOrdersRoutes);
app.use("/api/notifications", notificationsRoutes);

// 404
app.use((req, res) => {
  res.status(404).json({ error: "Not found" });
});

// Error handler
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: "Internal server error" });
});

export default app;
