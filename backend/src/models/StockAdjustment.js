import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";
import Product from "./Product.js";
import User from "./User.js";

const StockAdjustment = sequelize.define(
  "StockAdjustment",
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    productId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: { model: "products", key: "id" },
      field: "product_id",
    },
    branch: {
      type: DataTypes.ENUM("Konel", "Sabiyan"),
      allowNull: false,
    },
    adjustmentType: {
      type: DataTypes.STRING(50),
      allowNull: false,
      field: "adjustment_type",
    },
    quantityChange: {
      type: DataTypes.INTEGER,
      allowNull: false,
      field: "quantity_change",
    },
    quantityBefore: {
      type: DataTypes.INTEGER,
      allowNull: false,
      field: "quantity_before",
    },
    quantityAfter: {
      type: DataTypes.INTEGER,
      allowNull: false,
      field: "quantity_after",
    },
    reason: {
      type: DataTypes.TEXT,
    },
    adjustedBy: {
      type: DataTypes.INTEGER,
      references: { model: "users", key: "id" },
      field: "adjusted_by",
    },
  },
  {
    tableName: "stock_adjustments",
    timestamps: true,
    underscored: true,
  }
);

StockAdjustment.belongsTo(Product, { foreignKey: "productId" });
StockAdjustment.belongsTo(User, { foreignKey: "adjustedBy" });

export default StockAdjustment;
