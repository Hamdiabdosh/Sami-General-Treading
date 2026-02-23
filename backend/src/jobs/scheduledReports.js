/**
 * Scheduled report emails.
 * Daily 7:00 AM: Revenue, transactions, top products (yesterday)
 * Weekly Monday 8:00 AM: P&L for last week, by branch
 * Monthly 1st 8:00 AM: P&L for last month
 * Uses REPORT_EMAIL (comma-separated) and existing SMTP config.
 */
import { Op } from "sequelize";
import sequelize from "../config/database.js";
import Sale from "../models/Sale.js";
import SaleItem from "../models/SaleItem.js";
import Product from "../models/Product.js";
import Expense from "../models/Expense.js";

function getReportEmails() {
  const email = process.env.REPORT_EMAIL || process.env.NOTIFICATION_EMAIL;
  if (!email) return [];
  return email.split(",").map((e) => e.trim()).filter(Boolean);
}

async function sendReportEmail(subject, text, html) {
  const recipients = getReportEmails();
  if (recipients.length === 0) {
    console.log(`[ScheduledReports] No REPORT_EMAIL set. Would have sent: ${subject}`);
    return;
  }
  if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
    console.log(`[ScheduledReports] SMTP not configured. Would have sent: ${subject}`);
    return;
  }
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
      to: recipients.join(", "),
      subject,
      text,
      html: html || text.replace(/\n/g, "<br>"),
    });
    console.log(`[ScheduledReports] Email sent: ${subject}`);
  } catch (err) {
    console.error("[ScheduledReports] Email failed:", err.message);
  }
}

async function getDailySummary() {
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const from = new Date(yesterday);
  from.setHours(0, 0, 0, 0);
  const to = new Date(yesterday);
  to.setHours(23, 59, 59, 999);

  const sales = await Sale.findAll({
    where: {
      status: "completed",
      createdAt: { [Op.between]: [from, to] },
    },
    include: [
      {
        model: SaleItem,
        as: "SaleItems",
        include: [{ model: Product, as: "Product", attributes: ["id", "name"] }],
      },
    ],
  });

  const totalRevenue = sales.reduce((sum, s) => sum + parseFloat(s.totalAmount || 0), 0);
  const byBranch = { Konel: 0, Sabiyan: 0 };
  const productQty = {};
  for (const s of sales) {
    const amt = parseFloat(s.totalAmount || 0);
    if (s.branch && byBranch[s.branch] !== undefined) byBranch[s.branch] += amt;
    for (const item of s.SaleItems || []) {
      const name = item.Product?.name || "Unknown";
      productQty[name] = (productQty[name] || 0) + (item.quantity || 0);
    }
  }
  const topProducts = Object.entries(productQty)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([name, qty]) => `${name}: ${qty} units`);

  return {
    date: yesterday.toISOString().split("T")[0],
    totalRevenue,
    transactionCount: sales.length,
    byBranch,
    topProducts,
  };
}

async function getProfitLoss(from, to) {
  const saleWhere = {
    status: "completed",
    createdAt: { [Op.between]: [from, to] },
  };
  const expenseWhere = {
    date: { [Op.between]: [from.toISOString().split("T")[0], to.toISOString().split("T")[0]] },
  };

  const sales = await Sale.findAll({
    where: saleWhere,
    include: [
      {
        model: SaleItem,
        as: "SaleItems",
        include: [{ model: Product, as: "Product", attributes: ["id", "costPrice"] }],
      },
    ],
  });

  let totalRevenue = 0;
  let totalCOGS = 0;
  const byBranch = { Konel: { revenue: 0, cogs: 0 }, Sabiyan: { revenue: 0, cogs: 0 } };
  for (const sale of sales) {
    const amt = parseFloat(sale.totalAmount || 0);
    totalRevenue += amt;
    if (sale.branch && byBranch[sale.branch]) {
      byBranch[sale.branch].revenue += amt;
    }
    for (const item of sale.SaleItems || []) {
      const cost = parseFloat(item.Product?.costPrice) || 0;
      const cogs = cost * (item.quantity || 0);
      totalCOGS += cogs;
      if (sale.branch && byBranch[sale.branch]) {
        byBranch[sale.branch].cogs += cogs;
      }
    }
  }

  const expenses = await Expense.findAll({ where: expenseWhere });
  let totalExpenses = 0;
  const expByBranch = { Konel: 0, Sabiyan: 0 };
  for (const e of expenses) {
    const amt = parseFloat(e.amount) || 0;
    totalExpenses += amt;
    if (e.branch && expByBranch[e.branch] !== undefined) expByBranch[e.branch] += amt;
  }

  const grossProfit = totalRevenue - totalCOGS;
  const netProfit = grossProfit - totalExpenses;
  const byBranchPnl = {};
  for (const [branch, data] of Object.entries(byBranch)) {
    const exp = expByBranch[branch] || 0;
    byBranchPnl[branch] = {
      revenue: data.revenue,
      cogs: data.cogs,
      grossProfit: data.revenue - data.cogs,
      expenses: exp,
      netProfit: data.revenue - data.cogs - exp,
    };
  }

  return {
    totalRevenue,
    totalCOGS,
    totalExpenses,
    grossProfit,
    netProfit,
    byBranch: byBranchPnl,
  };
}

function formatBirr(n) {
  return typeof n === "number" ? n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "0.00";
}

export async function runDailyReport() {
  try {
    const data = await getDailySummary();
    const subject = `[Sami Trading] Daily Summary — ${data.date}`;
    const text = [
      `Daily Summary for ${data.date}`,
      ``,
      `Revenue: ${formatBirr(data.totalRevenue)}`,
      `Transactions: ${data.transactionCount}`,
      ``,
      `By Branch:`,
      `  Konel: ${formatBirr(data.byBranch.Konel)}`,
      `  Sabiyan: ${formatBirr(data.byBranch.Sabiyan)}`,
      ``,
      `Top Products:`,
      ...data.topProducts.map((p) => `  - ${p}`),
    ].join("\n");
    const html = `
      <h2>Daily Summary — ${data.date}</h2>
      <p><strong>Revenue:</strong> ${formatBirr(data.totalRevenue)}</p>
      <p><strong>Transactions:</strong> ${data.transactionCount}</p>
      <h3>By Branch</h3>
      <ul>
        <li>Konel: ${formatBirr(data.byBranch.Konel)}</li>
        <li>Sabiyan: ${formatBirr(data.byBranch.Sabiyan)}</li>
      </ul>
      <h3>Top Products</h3>
      <ul>${data.topProducts.map((p) => `<li>${p}</li>`).join("")}</ul>
    `;
    await sendReportEmail(subject, text, html);
  } catch (err) {
    console.error("[ScheduledReports] Daily report error:", err);
  }
}

export async function runWeeklyReport() {
  try {
    const now = new Date();
    const lastMonday = new Date(now);
    lastMonday.setDate(lastMonday.getDate() - 7 - now.getDay() + 1);
    const from = new Date(lastMonday);
    from.setHours(0, 0, 0, 0);
    const to = new Date(lastMonday);
    to.setDate(to.getDate() + 6);
    to.setHours(23, 59, 59, 999);

    const data = await getProfitLoss(from, to);
    const subject = `[Sami Trading] Weekly P&L — ${from.toISOString().split("T")[0]} to ${to.toISOString().split("T")[0]}`;
    const text = [
      `Weekly P&L Report`,
      `Period: ${from.toISOString().split("T")[0]} to ${to.toISOString().split("T")[0]}`,
      ``,
      `Total Revenue: ${formatBirr(data.totalRevenue)}`,
      `Total COGS: ${formatBirr(data.totalCOGS)}`,
      `Gross Profit: ${formatBirr(data.grossProfit)}`,
      `Operating Expenses: ${formatBirr(data.totalExpenses)}`,
      `Net Profit: ${formatBirr(data.netProfit)}`,
      ``,
      `By Branch:`,
      ...Object.entries(data.byBranch).map(
        ([b, d]) =>
          `  ${b}: Revenue ${formatBirr(d.revenue)}, Net ${formatBirr(d.netProfit)}`
      ),
    ].join("\n");
    const html = `
      <h2>Weekly P&L Report</h2>
      <p>Period: ${from.toISOString().split("T")[0]} to ${to.toISOString().split("T")[0]}</p>
      <p><strong>Total Revenue:</strong> ${formatBirr(data.totalRevenue)}</p>
      <p><strong>Gross Profit:</strong> ${formatBirr(data.grossProfit)}</p>
      <p><strong>Net Profit:</strong> ${formatBirr(data.netProfit)}</p>
      <h3>By Branch</h3>
      <ul>
        ${Object.entries(data.byBranch)
          .map(([b, d]) => `<li>${b}: Revenue ${formatBirr(d.revenue)}, Net ${formatBirr(d.netProfit)}</li>`)
          .join("")}
      </ul>
    `;
    await sendReportEmail(subject, text, html);
  } catch (err) {
    console.error("[ScheduledReports] Weekly report error:", err);
  }
}

export async function runMonthlyReport() {
  try {
    const now = new Date();
    const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const from = new Date(lastMonth);
    from.setHours(0, 0, 0, 0);
    const to = new Date(lastMonth.getFullYear(), lastMonth.getMonth() + 1, 0);
    to.setHours(23, 59, 59, 999);

    const data = await getProfitLoss(from, to);
    const monthLabel = from.toLocaleString("default", { month: "long", year: "numeric" });
    const subject = `[Sami Trading] Monthly P&L — ${monthLabel}`;
    const text = [
      `Monthly P&L Report — ${monthLabel}`,
      ``,
      `Total Revenue: ${formatBirr(data.totalRevenue)}`,
      `Total COGS: ${formatBirr(data.totalCOGS)}`,
      `Gross Profit: ${formatBirr(data.grossProfit)}`,
      `Operating Expenses: ${formatBirr(data.totalExpenses)}`,
      `Net Profit: ${formatBirr(data.netProfit)}`,
      ``,
      `By Branch:`,
      ...Object.entries(data.byBranch).map(
        ([b, d]) =>
          `  ${b}: Revenue ${formatBirr(d.revenue)}, Net ${formatBirr(d.netProfit)}`
      ),
    ].join("\n");
    const html = `
      <h2>Monthly P&L Report — ${monthLabel}</h2>
      <p><strong>Total Revenue:</strong> ${formatBirr(data.totalRevenue)}</p>
      <p><strong>Gross Profit:</strong> ${formatBirr(data.grossProfit)}</p>
      <p><strong>Net Profit:</strong> ${formatBirr(data.netProfit)}</p>
      <h3>By Branch</h3>
      <ul>
        ${Object.entries(data.byBranch)
          .map(([b, d]) => `<li>${b}: Revenue ${formatBirr(d.revenue)}, Net ${formatBirr(d.netProfit)}</li>`)
          .join("")}
      </ul>
    `;
    await sendReportEmail(subject, text, html);
  } catch (err) {
    console.error("[ScheduledReports] Monthly report error:", err);
  }
}
