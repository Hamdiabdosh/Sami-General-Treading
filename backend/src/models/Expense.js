import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";
import ExpenseCategory from "./ExpenseCategory.js";

const Expense = sequelize.define(
  "Expense",
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    categoryId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: { model: "expense_categories", key: "id" },
      field: "category_id",
    },
    amount: {
      type: DataTypes.DECIMAL(12, 2),
      allowNull: false,
    },
    date: {
      type: DataTypes.DATEONLY,
      allowNull: false,
    },
    branch: {
      type: DataTypes.ENUM("Konel", "Sabiyan"),
      allowNull: false,
      defaultValue: "Konel",
    },
    description: {
      type: DataTypes.TEXT,
    },
  },
  {
    tableName: "expenses",
    timestamps: true,
    underscored: true,
  }
);

Expense.belongsTo(ExpenseCategory, { foreignKey: "categoryId" });
ExpenseCategory.hasMany(Expense, { foreignKey: "categoryId" });

export default Expense;
