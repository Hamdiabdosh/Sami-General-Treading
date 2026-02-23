import { describe, it, expect, beforeAll, beforeEach } from "vitest";
import request from "supertest";
import app from "../app.js";
import { loginAs } from "./helpers.js";
import { seedTestData } from "./setup.js";
import ProductStock from "../models/ProductStock.js";

describe("Test 2: Atomic Race Condition (Sales vs. Inventory)", () => {
  let cashierToken;
  let productId;

  beforeAll(async () => {
    const { atomicProduct } = await seedTestData();
    productId = atomicProduct.id;
    cashierToken = await loginAs("test_cashier", "Test@123");
  });

  beforeEach(async () => {
    let stock = await ProductStock.findOne({ where: { productId, branch: "Konel" } });
    if (stock) {
      await stock.update({ quantity: 1, lowThreshold: 0 });
    } else {
      await ProductStock.create({ productId, branch: "Konel", quantity: 1, lowThreshold: 0 });
    }
  });

  it("only one sale succeeds when two complete sale at same time; stock ends at 0", async () => {
    const payload = {
      branch: "Konel",
      paymentMethod: "Cash",
      items: [{ productId, quantity: 1 }],
    };

    const [res1, res2] = await Promise.all([
      request(app)
        .post("/api/sales")
        .set("Authorization", `Bearer ${cashierToken}`)
        .set("Content-Type", "application/json")
        .send(payload),
      request(app)
        .post("/api/sales")
        .set("Authorization", `Bearer ${cashierToken}`)
        .set("Content-Type", "application/json")
        .send(payload),
    ]);

    const successCount = [res1, res2].filter((r) => r.status === 201).length;
    const failCount = [res1, res2].filter((r) => r.status === 400).length;

    expect(successCount).toBe(1);
    expect(failCount).toBe(1);

    const failedRes = res1.status === 400 ? res1 : res2;
    expect(failedRes.body?.error).toMatch(/Insufficient|insufficient/i);

    const stock = await ProductStock.findOne({
      where: { productId, branch: "Konel" },
    });
    expect(stock.quantity).toBe(0);
  });
});
