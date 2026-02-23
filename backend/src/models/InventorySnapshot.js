import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";

const InventorySnapshot = sequelize.define(
  "InventorySnapshot",
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    snapshotDate: {
      type: DataTypes.DATEONLY,
      allowNull: false,
      field: "snapshot_date",
    },
    branch: {
      type: DataTypes.ENUM("Konel", "Sabiyan"),
      allowNull: false,
    },
    totalValue: {
      type: DataTypes.DECIMAL(14, 2),
      allowNull: false,
      defaultValue: 0,
      field: "total_value",
    },
  },
  {
    tableName: "inventory_snapshots",
    timestamps: true,
    underscored: true,
    updatedAt: false,
  }
);

export default InventorySnapshot;
