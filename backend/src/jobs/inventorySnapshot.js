/**
 * Daily inventory snapshot job.
 * Runs at end of day (23:55) to store inventory value per branch.
 * Used for trend analysis and inventory turnover calculations.
 */
import ProductStock from "../models/ProductStock.js";
import Product from "../models/Product.js";
import InventorySnapshot from "../models/InventorySnapshot.js";

async function computeInventoryValueByBranch(branchFilter = null) {
  const stockWhere = branchFilter ? { branch: branchFilter } : {};
  const stocks = await ProductStock.findAll({
    where: stockWhere,
    include: [{ model: Product, as: "Product", attributes: ["id", "costPrice", "unitPrice"] }],
  });
  const byBranch = { Konel: 0, Sabiyan: 0 };
  for (const s of stocks) {
    const cost = parseFloat(s.Product?.costPrice || s.Product?.unitPrice) || 0;
    const value = cost * (s.quantity || 0);
    if (s.branch && byBranch[s.branch] !== undefined) {
      byBranch[s.branch] += value;
    }
  }
  return byBranch;
}

export async function runInventorySnapshot() {
  try {
    const today = new Date().toISOString().slice(0, 10);
    const byBranch = await computeInventoryValueByBranch();

    for (const branch of ["Konel", "Sabiyan"]) {
      const value = byBranch[branch] || 0;
      const [snapshot] = await InventorySnapshot.findOrCreate({
        where: { snapshotDate: today, branch },
        defaults: { snapshotDate: today, branch, totalValue: value },
      });
      await snapshot.update({ totalValue: value });
    }
    console.log(`[InventorySnapshot] Saved snapshots for ${today}: Konel=${byBranch.Konel}, Sabiyan=${byBranch.Sabiyan}`);
  } catch (err) {
    console.error("[InventorySnapshot] Error:", err);
  }
}
