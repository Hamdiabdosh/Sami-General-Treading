import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";
import PurchaseOrder from "./PurchaseOrder.js";
import Product from "./Product.js";

const PurchaseOrderItem = sequelize.define(
  "PurchaseOrderItem",
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    purchaseOrderId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: { model: "purchase_orders", key: "id" },
      field: "purchase_order_id",
    },
    productId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: { model: "products", key: "id" },
      field: "product_id",
    },
    quantityOrdered: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
      field: "quantity_ordered",
    },
    quantityReceived: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
      field: "quantity_received",
    },
    unitCost: {
      type: DataTypes.DECIMAL(12, 2),
      defaultValue: 0,
      field: "unit_cost",
    },
  },
  {
    tableName: "purchase_order_items",
    timestamps: false,
    underscored: true,
  }
);

PurchaseOrderItem.belongsTo(PurchaseOrder, { foreignKey: "purchaseOrderId" });
PurchaseOrderItem.belongsTo(Product, { foreignKey: "productId", as: "Product" });
Product.hasMany(PurchaseOrderItem, { foreignKey: "productId" });

export default PurchaseOrderItem;
