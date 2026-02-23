import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";

const Supplier = sequelize.define(
  "Supplier",
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    name: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    phone: {
      type: DataTypes.STRING(50),
    },
    email: {
      type: DataTypes.STRING(255),
    },
    address: {
      type: DataTypes.TEXT,
    },
    leadTimeDays: {
      type: DataTypes.INTEGER,
      allowNull: true,
      field: "lead_time_days",
    },
  },
  {
    tableName: "suppliers",
    timestamps: true,
    underscored: true,
  }
);

export default Supplier;
