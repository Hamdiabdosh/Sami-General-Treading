import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";
import Sale from "./Sale.js";
import User from "./User.js";

const ReturnRequest = sequelize.define(
  "ReturnRequest",
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    saleId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      field: "sale_id",
    },
    requestedBy: {
      type: DataTypes.INTEGER,
      allowNull: false,
      field: "requested_by",
    },
    requestedAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
      field: "requested_at",
    },
    status: {
      type: DataTypes.ENUM("pending", "approved", "rejected"),
      defaultValue: "pending",
    },
    approvedBy: {
      type: DataTypes.INTEGER,
      allowNull: true,
      field: "approved_by",
    },
    approvedAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: "approved_at",
    },
  },
  {
    tableName: "return_requests",
    timestamps: false,
    underscored: true,
  }
);

ReturnRequest.belongsTo(Sale, { foreignKey: "saleId" });
ReturnRequest.belongsTo(User, { foreignKey: "requestedBy" });
ReturnRequest.belongsTo(User, { foreignKey: "approvedBy" });

export default ReturnRequest;
