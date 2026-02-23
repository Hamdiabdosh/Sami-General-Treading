/**
 * Low-stock notification job.
 * Runs daily (e.g. 8:00 AM) to check items where quantity <= lowThreshold.
 * Logs to console; optionally sends email when NOTIFICATION_EMAIL is set.
 */
import ProductStock from "../models/ProductStock.js";
import Product from "../models/Product.js";
import Category from "../models/Category.js";
import Supplier from "../models/Supplier.js";

async function getLowStockItems() {
  const stocks = await ProductStock.findAll({
    where: {},
    include: [
      {
        model: Product,
        as: "Product",
        include: [
          { model: Category, as: "Category", attributes: ["name"] },
          { model: Supplier, as: "Supplier", attributes: ["id", "name", "leadTimeDays"], required: false },
        ],
      },
    ],
  });
  return stocks.filter((s) => s.lowThreshold > 0 && s.quantity <= s.lowThreshold);
}

function formatLowStockMessage(items) {
  const lines = items.map((s) => {
    const supplier = s.Product?.Supplier;
    const leadTime = supplier?.leadTimeDays;
    const orderBy =
      leadTime != null && leadTime > 0
        ? new Date(Date.now() + leadTime * 24 * 60 * 60 * 1000).toISOString().split("T")[0]
        : "N/A";
    return `  - ${s.Product?.name} (${s.Product?.Category?.name}) @ ${s.branch}: ${s.quantity}/${s.lowThreshold} | Order by: ${orderBy}`;
  });
  return `Low-stock alert (${items.length} item(s)):\n${lines.join("\n")}`;
}

async function sendNotification(items) {
  const message = formatLowStockMessage(items);
  const email = process.env.NOTIFICATION_EMAIL;

  if (email && process.env.SMTP_USER && process.env.SMTP_PASS) {
    try {
      const nodemailer = await import("nodemailer");
      const transporter = nodemailer.default.createTransport({
        host: process.env.SMTP_HOST || "smtp.gmail.com",
        port: parseInt(process.env.SMTP_PORT || "587", 10),
        secure: process.env.SMTP_SECURE === "true",
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS,
        },
      });
      await transporter.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to: email,
        subject: `[Sami Trading] Low-stock alert: ${items.length} item(s)`,
        text: message,
      });
      console.log(`[LowStockJob] Email sent to ${email}`);
    } catch (err) {
      console.error("[LowStockJob] Email failed, falling back to log:", err.message);
      console.log(`[LowStockJob] ${message}`);
    }
  } else {
    console.log(`[LowStockJob] ${message}`);
  }
}

export async function runLowStockNotification() {
  try {
    const items = await getLowStockItems();
    if (items.length === 0) {
      console.log("[LowStockJob] No low-stock items.");
      return;
    }
    await sendNotification(items);
  } catch (err) {
    console.error("[LowStockJob] Error:", err);
  }
}
