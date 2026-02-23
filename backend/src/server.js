import cron from "node-cron";

import app from "./app.js";
import sequelize from "./config/database.js";
import { runLowStockNotification } from "./jobs/lowStockNotification.js";
import { runInventorySnapshot } from "./jobs/inventorySnapshot.js";
import { runDailyReport, runWeeklyReport, runMonthlyReport } from "./jobs/scheduledReports.js";

const PORT = process.env.PORT || 3001;

// Start server (skip when running tests)
const start = async () => {
  try {
    await sequelize.authenticate();
    console.log("Database connection established.");
  } catch (err) {
    console.error("Unable to connect to database:", err.message);
    process.exit(1);
  }

  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });

  // Daily low-stock notification at 8:00 AM
  cron.schedule("0 8 * * *", () => {
    runLowStockNotification();
  });
  console.log("Low-stock cron job scheduled (daily 8:00 AM).");

  // Daily inventory snapshot at 23:55 (end of day)
  cron.schedule("55 23 * * *", () => {
    runInventorySnapshot();
  });
  console.log("Inventory snapshot cron job scheduled (daily 23:55).");

  // Run snapshot once on startup so current month has data
  runInventorySnapshot().catch(() => {});

  // Scheduled reports (REPORT_EMAIL, SMTP required)
  cron.schedule("0 7 * * *", () => runDailyReport());
  cron.schedule("0 8 * * 1", () => runWeeklyReport());
  cron.schedule("0 8 1 * *", () => runMonthlyReport());
  console.log("Scheduled reports cron jobs: daily 7:00, weekly Mon 8:00, monthly 1st 8:00.");
};

start();
