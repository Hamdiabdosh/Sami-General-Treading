import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";
import Sale from "./Sale.js";
import SaleItem from "./SaleItem.js";
import Product from "./Product.js";
import User from "./User.js";

const SaleReturnItem = sequelize.define(
  "SaleReturnItem",
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    saleId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: { model: "sales", key: "id" },
      field: "sale_id",
    },
    saleItemId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: { model: "sale_items", key: "id" },
      field: "sale_item_id",
    },
    productId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: { model: "products", key: "id" },
      field: "product_id",
    },
    quantityReturned: {
      type: DataTypes.INTEGER,
      allowNull: false,
      field: "quantity_returned",
    },
    unitPrice: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
      field: "unit_price",
    },
    subtotalRefunded: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
      field: "subtotal_refunded",
    },
    returnRequestId: {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: { model: "return_requests", key: "id" },
      field: "return_request_id",
    },
    status: {
      type: DataTypes.ENUM("pending", "approved", "rejected"),
      defaultValue: "pending",
    },
    approvedBy: {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: { model: "users", key: "id" },
      field: "approved_by",
    },
    approvedAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: "approved_at",
    },
  },
  {
    tableName: "sale_return_items",
    timestamps: true,
    underscored: true,
    createdAt: "created_at",
    updatedAt: "updated_at",
  }
);

SaleReturnItem.belongsTo(Sale, { foreignKey: "saleId" });
SaleReturnItem.belongsTo(SaleItem, { foreignKey: "saleItemId" });
SaleReturnItem.belongsTo(Product, { foreignKey: "productId" });
SaleReturnItem.belongsTo(User, { foreignKey: "approvedBy" });

export default SaleReturnItem;
