import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";
import Category from "./Category.js";
import Supplier from "./Supplier.js";

const Product = sequelize.define(
  "Product",
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    categoryId: {
      type: DataTypes.INTEGER,
      references: { model: "categories", key: "id" },
      field: "category_id",
    },
    supplierId: {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: { model: "suppliers", key: "id" },
      field: "supplier_id",
    },
    sku: {
      type: DataTypes.STRING(50),
      unique: true,
    },
    name: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    description: {
      type: DataTypes.TEXT,
    },
    imageUrl: {
      type: DataTypes.TEXT,
      allowNull: true,
      field: "image_url",
    },
    costPrice: {
      type: DataTypes.DECIMAL(12, 2),
      defaultValue: 0,
      field: "cost_price",
    },
    retailPrice: {
      type: DataTypes.DECIMAL(12, 2),
      defaultValue: 0,
      field: "retail_price",
    },
    wholesalePrice: {
      type: DataTypes.DECIMAL(12, 2),
      defaultValue: 0,
      field: "wholesale_price",
    },
    unitPrice: {
      type: DataTypes.DECIMAL(12, 2),
      defaultValue: 0,
      field: "unit_price",
    },
    isActive: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
      field: "is_active",
    },
  },
  {
    tableName: "products",
    timestamps: true,
    underscored: true,
  }
);

Product.belongsTo(Category, { foreignKey: "categoryId" });
Category.hasMany(Product, { foreignKey: "categoryId" });
Product.belongsTo(Supplier, { foreignKey: "supplierId" });
Supplier.hasMany(Product, { foreignKey: "supplierId" });

export default Product;
