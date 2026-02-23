import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";

const AdjustmentType = sequelize.define(
  "AdjustmentType",
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    name: {
      type: DataTypes.STRING(50),
      allowNull: false,
      unique: true,
    },
    isPositive: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
      field: "is_positive",
    },
    isReconciliation: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
      field: "is_reconciliation",
    },
    isSystem: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
      field: "is_system",
    },
  },
  {
    tableName: "adjustment_types",
    timestamps: true,
    underscored: true,
  }
);

export default AdjustmentType;
