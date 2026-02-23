import { describe, it, expect, beforeAll, beforeEach } from "vitest";
import { loginAs, apiPost, apiGet } from "./helpers.js";
import { seedTestData } from "./setup.js";
import ProductStock from "../models/ProductStock.js";
import StockAdjustment from "../models/StockAdjustment.js";

describe("Test 1: Ghost Stock Audit (Reconciliation)", () => {
  let managerToken;
  let productId;

  beforeAll(async () => {
    const { cementProduct } = await seedTestData();
    productId = cementProduct.id;
    managerToken = await loginAs("test_manager", "Test@123");
  });

  beforeEach(async () => {
    let stock = await ProductStock.findOne({ where: { productId, branch: "Konel" } });
    if (stock) {
      await stock.update({ quantity: 100, lowThreshold: 10 });
    } else {
      await ProductStock.create({ productId, branch: "Konel", quantity: 100, lowThreshold: 10 });
    }
  });

  it("reconciles stock from 100 to 92 and creates stock_adjustments entry", async () => {
    const res = await apiPost("/inventory/adjust", managerToken, {
      productId,
      branch: "Konel",
      adjustmentType: "reconciliation",
      quantityChange: -8,
      reason: "Physical count discrepancy - 8 units unaccounted",
    });

    expect(res.status).toBe(200);
    expect(res.body?.quantity).toBe(92);

    const stock = await ProductStock.findOne({
      where: { productId, branch: "Konel" },
    });
    expect(stock.quantity).toBe(92);

    const adjustment = await StockAdjustment.findOne({
      where: { productId, branch: "Konel", adjustmentType: "reconciliation" },
      order: [["createdAt", "DESC"]],
    });
    expect(adjustment).toBeTruthy();
    expect(adjustment.quantityChange).toBe(-8);
    expect(adjustment.quantityAfter).toBe(92);
  });

  it("Manager can see the -8 loss in audit trail", async () => {
    const res = await apiGet("/inventory/audit-trail", managerToken);
    expect(res.status).toBe(200);

    const reconciliationEntry = res.body?.find(
      (a) =>
        a.productName === "Cement" &&
        a.branch === "Konel" &&
        a.type === "reconciliation" &&
        a.quantityChange === -8 &&
        a.quantityAfter === 92
    );
    expect(reconciliationEntry).toBeTruthy();
  });
});
