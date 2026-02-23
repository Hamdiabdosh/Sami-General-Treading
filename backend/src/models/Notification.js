import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";
import Role from "./Role.js";
import Product from "./Product.js";

const Notification = sequelize.define(
  "Notification",
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    type: {
      type: DataTypes.ENUM("low_stock", "out_of_stock", "return_request"),
      allowNull: false,
    },
    message: {
      type: DataTypes.STRING(500),
      allowNull: false,
    },
    branch: {
      type: DataTypes.ENUM("Konel", "Sabiyan"),
      allowNull: false,
    },
    roleId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: { model: "roles", key: "id" },
      field: "role_id",
    },
    productId: {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: { model: "products", key: "id" },
      field: "product_id",
    },
    saleId: {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: { model: "sales", key: "id" },
      field: "sale_id",
    },
  },
  {
    tableName: "notifications",
    timestamps: true,
    underscored: true,
    createdAt: "created_at",
    updatedAt: false,
  }
);

Notification.belongsTo(Role, { foreignKey: "roleId" });
Notification.belongsTo(Product, { foreignKey: "productId" });

export default Notification;
