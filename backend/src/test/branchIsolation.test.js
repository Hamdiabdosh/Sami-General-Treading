import { describe, it, expect, beforeAll } from "vitest";
import { loginAs, apiPost } from "./helpers.js";
import { seedTestData } from "./setup.js";

describe("Test 3: Branch Isolation Security Check", () => {
  let invSabiyanToken;
  let productId;

  beforeAll(async () => {
    const { cementProduct } = await seedTestData();
    productId = cementProduct.id;

    invSabiyanToken = await loginAs("test_inv_sabiyan", "Test@123");
  });

  it("returns 403 when Inventory Staff (Sabiyan) tries to Receive Stock at Konel", async () => {
    const res = await apiPost("/inventory/receive", invSabiyanToken, {
      productId,
      branch: "Konel",
      quantity: 10,
      reason: "Attempting cross-branch access",
    });

    expect(res.status).toBe(403);
    expect(res.body?.error).toMatch(/assigned branch|only update stock/i);
  });

  it("returns 403 when Inventory Staff (Sabiyan) tries to Adjust Stock at Konel", async () => {
    const res = await apiPost("/inventory/adjust", invSabiyanToken, {
      productId,
      branch: "Konel",
      adjustmentType: "damaged",
      quantity: 1,
      reason: "Attempting cross-branch access",
    });

    expect(res.status).toBe(403);
    expect(res.body?.error).toMatch(/assigned branch|only update stock/i);
  });
});
