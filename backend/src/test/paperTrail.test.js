import { describe, it, expect, beforeAll, beforeEach } from "vitest";
import { loginAs, apiPost, apiGet } from "./helpers.js";
import { seedTestData } from "./setup.js";
import ProductStock from "../models/ProductStock.js";
import User from "../models/User.js";

describe("Test 5: Paper Trail Audit", () => {
  let managerToken;
  let abdulToken;
  let productId;
  let abdulId;

  beforeAll(async () => {
    const { cementProduct } = await seedTestData();
    productId = cementProduct.id;
    managerToken = await loginAs("test_manager", "Test@123");
    abdulToken = await loginAs("test_abdul", "Test@123");

    const abdul = await User.findOne({ where: { username: "test_abdul" } });
    abdulId = abdul.id;
  });

  beforeEach(async () => {
    let stock = await ProductStock.findOne({ where: { productId, branch: "Konel" } });
    if (stock) {
      await stock.update({ quantity: 100, lowThreshold: 10 });
    } else {
      await ProductStock.create({ productId, branch: "Konel", quantity: 100, lowThreshold: 10 });
    }
  });

  it("Manager can filter audit logs by Date, Branch, and User", async () => {
    await apiPost("/inventory/adjust", abdulToken, {
      productId,
      branch: "Konel",
      adjustmentType: "reconciliation",
      quantityChange: -8,
      reason: "Reconciliation",
    });

    const today = new Date().toISOString().slice(0, 10);
    const res = await apiGet(
      `/inventory/audit-trail?branch=Konel&from=${today}&to=${today}&userId=${abdulId}`,
      managerToken
    );
    expect(res.status).toBe(200);

    const entry = res.body?.find(
      (a) =>
        a.productName === "Cement" &&
        a.branch === "Konel" &&
        a.type === "reconciliation" &&
        a.quantityChange === -8 &&
        a.quantityAfter === 92
    );
    expect(entry).toBeTruthy();
  });

  it("Audit log contains Who, What, When, Where for reconciliation", async () => {
    await apiPost("/inventory/adjust", abdulToken, {
      productId,
      branch: "Konel",
      adjustmentType: "reconciliation",
      quantityChange: -8,
      reason: "Reconciliation",
    });

    const today = new Date().toISOString().slice(0, 10);
    const res = await apiGet(
      `/inventory/audit-trail?branch=Konel&from=${today}&to=${today}&userId=${abdulId}`,
      managerToken
    );
    expect(res.status).toBe(200);

    const entry = res.body?.find(
      (a) =>
        a.productName === "Cement" &&
        a.branch === "Konel" &&
        a.type === "reconciliation" &&
        a.quantityChange === -8
    );
    expect(entry).toBeTruthy();

    expect(entry.adjustedBy).toMatch(/Abdul/i);
    expect(entry.productName).toBe("Cement");
    expect(entry.branch).toBe("Konel");
    expect(entry.quantityBefore).toBe(100);
    expect(entry.quantityAfter).toBe(92);
    expect(entry.quantityChange).toBe(-8);
    expect(entry.reason).toMatch(/Reconciliation/i);
    expect(entry.createdAt).toBeTruthy();

    const auditMessage = `User '${entry.adjustedBy}' adjusted ${entry.productName} stock at '${entry.branch}' from ${entry.quantityBefore} to ${entry.quantityAfter} (Reason: ${entry.reason})`;
    expect(auditMessage).toContain("Abdul");
    expect(auditMessage).toContain("Cement");
    expect(auditMessage).toContain("Konel");
    expect(auditMessage).toContain("100");
    expect(auditMessage).toContain("92");
    expect(auditMessage).toContain("Reconciliation");
  });
});
