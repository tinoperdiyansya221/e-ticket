const { Sequelize } = require("sequelize");
require("dotenv").config();

const sequelize = new Sequelize({
  dialect: process.env.NODE_ENV === "production" ? "postgres" : "sqlite",
  storage:
    process.env.NODE_ENV === "production" ? undefined : "./database.sqlite",
  host: process.env.NODE_ENV === "production" ? process.env.DB_HOST : undefined,
  port: process.env.NODE_ENV === "production" ? process.env.DB_PORT : undefined,
  database:
    process.env.NODE_ENV === "production" ? process.env.DB_NAME : undefined,
  username:
    process.env.NODE_ENV === "production" ? process.env.DB_USER : undefined,
  password:
    process.env.NODE_ENV === "production" ? process.env.DB_PASSWORD : undefined,
  logging: false,
  define: {
    timestamps: true,
    underscored: true,
  },
});

const connectDB = async () => {
  try {
    await sequelize.authenticate();
    console.log("✅ Database connection established successfully.");

    // Sync models in development
    if (process.env.NODE_ENV !== "production") {
      await sequelize.sync({ force: false });
      console.log("✅ Database synchronized.");
    }
  } catch (error) {
    console.error("❌ Unable to connect to the database:", error);
    process.exit(1);
  }
};

module.exports = { sequelize, connectDB };
