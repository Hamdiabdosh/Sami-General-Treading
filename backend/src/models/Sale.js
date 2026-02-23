import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";
import User from "./User.js";
import SaleItem from "./SaleItem.js";

const Sale = sequelize.define(
  "Sale",
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    branch: {
      type: DataTypes.ENUM("Konel", "Sabiyan"),
      allowNull: false,
    },
    paymentMethod: {
      type: DataTypes.ENUM("Cash", "Bank Transfer", "Mobile Agent"),
      allowNull: false,
      defaultValue: "Cash",
      field: "payment_method",
    },
    totalAmount: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
      defaultValue: 0,
      field: "total_amount",
    },
    subtotalAmount: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
      defaultValue: 0,
      field: "subtotal_amount",
    },
    discountAmount: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
      defaultValue: 0,
      field: "discount_amount",
    },
    taxAmount: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
      defaultValue: 0,
      field: "tax_amount",
    },
    cashierId: {
      type: DataTypes.INTEGER,
      references: { model: "users", key: "id" },
      field: "cashier_id",
    },
    status: {
      type: DataTypes.ENUM("completed", "partially_returned", "returned"),
      defaultValue: "completed",
    },
  },
  {
    tableName: "sales",
    timestamps: true,
    underscored: true,
  }
);

Sale.belongsTo(User, { foreignKey: "cashierId", as: "Cashier" });
Sale.hasMany(SaleItem, { foreignKey: "saleId" });

export default Sale;
