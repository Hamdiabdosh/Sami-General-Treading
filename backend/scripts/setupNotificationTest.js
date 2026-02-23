/**
 * Setup for "Standard Form" Notification Test
 * Ensures at least one product has 5 units and low_threshold=5 at Konel branch.
 * Run: node scripts/setupNotificationTest.js
 */

import sequelize from "../src/config/database.js";
import Product from "../src/models/Product.js";
import ProductStock from "../src/models/ProductStock.js";

async function setup() {
  try {
    await sequelize.authenticate();

    const branch = "Konel";
    const targetQty = 5;
    const targetThreshold = 5;

    // Find or create a product with 5 units and threshold 5 at Konel
    const stocks = await ProductStock.findAll({ where: { branch } });

    let updated = false;
    for (const stock of stocks) {
      if (stock.quantity >= targetQty) {
        await stock.update({ quantity: targetQty, lowThreshold: targetThreshold });
        const product = await Product.findByPk(stock.productId, { attributes: ["name"] });
        console.log(`✓ Set product "${product?.name}" (id=${stock.productId}) at ${branch}: quantity=5, low_threshold=5`);
        updated = true;
        break;
      }
    }

    if (!updated) {
      const firstProduct = await Product.findByPk(stocks[0]?.productId || 1);
      if (!firstProduct) {
        console.error("No products found. Run seedData.js first.");
        process.exit(1);
      }
      const [stock] = await ProductStock.findOrCreate({
        where: { productId: firstProduct.id, branch },
        defaults: { quantity: targetQty, lowThreshold: targetThreshold },
      });
      await stock.update({ quantity: targetQty, lowThreshold: targetThreshold });
      console.log(`✓ Set product "${firstProduct.name}" (id=${firstProduct.id}) at ${branch}: quantity=5, low_threshold=5`);
    }

    console.log("\nReady for test. Next steps:");
    console.log("1. Log in as Manager (or Inventory Staff at Konel)");
    console.log("2. Go to Transactions, select Konel branch");
    console.log("3. Add 1 unit of the product above and complete the sale");
    console.log("4. Bell icon should show '1' (refreshes on sale completion)");
    console.log("5. Click the notification to mark as read → badge decreases");
  } catch (err) {
    console.error("Setup failed:", err.message);
    process.exit(1);
  } finally {
    await sequelize.close();
  }
}

setup();
