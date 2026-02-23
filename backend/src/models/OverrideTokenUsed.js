import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";

const OverrideTokenUsed = sequelize.define(
  "OverrideTokenUsed",
  {
    jti: {
      type: DataTypes.STRING(64),
      primaryKey: true,
    },
    usedAt: {
      type: DataTypes.DATE,
      allowNull: true,
      field: "used_at",
    },
  },
  {
    tableName: "override_token_used",
    timestamps: false,
    underscored: true,
  }
);

export default OverrideTokenUsed;
