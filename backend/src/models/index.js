// Load models and set up associations (avoids circular dependency)
import Product from "./Product.js";
import ProductStock from "./ProductStock.js";
import InventorySnapshot from "./InventorySnapshot.js";

Product.hasMany(ProductStock, { foreignKey: "productId" });

export { Product, ProductStock, InventorySnapshot };
