import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";
import Supplier from "./Supplier.js";
import User from "./User.js";

const PurchaseOrder = sequelize.define(
  "PurchaseOrder",
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    supplierId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: { model: "suppliers", key: "id" },
      field: "supplier_id",
    },
    branch: {
      type: DataTypes.STRING(50),
      allowNull: false,
    },
    status: {
      type: DataTypes.ENUM("draft", "pending", "received", "cancelled"),
      defaultValue: "draft",
    },
    createdBy: {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: { model: "users", key: "id" },
      field: "created_by",
    },
    receivedAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: "received_at",
    },
    notes: {
      type: DataTypes.TEXT,
    },
  },
  {
    tableName: "purchase_orders",
    timestamps: true,
    underscored: true,
    createdAt: "created_at",
    updatedAt: "updated_at",
  }
);

PurchaseOrder.belongsTo(Supplier, { foreignKey: "supplierId" });
Supplier.hasMany(PurchaseOrder, { foreignKey: "supplierId" });
PurchaseOrder.belongsTo(User, { foreignKey: "createdBy" });
User.hasMany(PurchaseOrder, { foreignKey: "createdBy" });

export default PurchaseOrder;
