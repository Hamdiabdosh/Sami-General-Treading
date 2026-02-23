import { DataTypes } from "sequelize";
import sequelize from "../config/database.js";
import User from "./User.js";
import Notification from "./Notification.js";

const NotificationRead = sequelize.define(
  "NotificationRead",
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    userId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: { model: "users", key: "id" },
      field: "user_id",
    },
    notificationId: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: { model: "notifications", key: "id" },
      field: "notification_id",
    },
    readAt: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
      field: "read_at",
    },
  },
  {
    tableName: "notification_reads",
    timestamps: false,
    underscored: true,
  }
);

NotificationRead.belongsTo(User, { foreignKey: "userId" });
NotificationRead.belongsTo(Notification, { foreignKey: "notificationId" });
User.hasMany(NotificationRead, { foreignKey: "userId" });
Notification.hasMany(NotificationRead, { foreignKey: "notificationId" });

export default NotificationRead;
