import bcrypt from "bcrypt";
import sequelize from "../src/config/database.js";
import User from "../src/models/User.js";
import Role from "../src/models/Role.js";

const ADMIN_PASSWORD = "Admin@123";

async function seedAdmin() {
  try {
    await sequelize.authenticate();
    const adminRole = await Role.findOne({ where: { name: "System Admin" } });
    if (!adminRole) {
      console.error("System Admin role not found. Run schema.sql first.");
      process.exit(1);
    }

    const existing = await User.findOne({ where: { username: "admin" } });
    if (existing) {
      console.log("System Admin user already exists.");
      process.exit(0);
    }

    const hash = await bcrypt.hash(ADMIN_PASSWORD, 10);
    await User.create({
      roleId: adminRole.id,
      username: "admin",
      email: "admin@sami-trading.com",
      passwordHash: hash,
      firstName: "System",
      lastName: "Administrator",
      branch: "Konel",
    });

    console.log("System Admin user created successfully.");
    console.log("Username: admin");
    console.log("Password: Admin@123");
    process.exit(0);
  } catch (err) {
    console.error("Seed failed:", err);
    process.exit(1);
  }
}

seedAdmin();
