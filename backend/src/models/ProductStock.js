import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";
import Product from "./Product.js";

const ProductStock = sequelize.define(
  "ProductStock",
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
    quantity: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
    },
    lowThreshold: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
      field: "low_threshold",
    },
  },
  {
    tableName: "product_stock",
    timestamps: true,
    underscored: true,
  }
);

ProductStock.belongsTo(Product, { foreignKey: "productId" });
Product.hasMany(ProductStock, { foreignKey: "productId" });

export default ProductStock;
