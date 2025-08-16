const express = require("express");
const cors = require("cors");
const cron = require("node-cron");
require("dotenv").config();

const { connectDB } = require("./db");
const routes = require("./routes");
const ApiResponse = require("./utils/response");
const TicketController = require("./controllers/ticketController");

// Import models untuk inisialisasi relasi
require("./models");

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(
  cors({
    origin: [
      process.env.FRONTEND_URL || "http://localhost:5173",
      "http://localhost:5174",
      "http://eticket-bokori.duckdns.org",
      /^http:\/\/192\.168\./,
      /^http:\/\/172\./,
      /^http:\/\/10\./,
      /^http:\/\/.*:5173$/,
      /^http:\/\/.*:5174$/,
    ],
    credentials: true,
  })
);

app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));

// Serve static files from public directory
app.use('/public', express.static('public'));

// Request logging middleware
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
  next();
});

// Routes
app.use("/api", routes);

// Root endpoint
app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "Selamat datang di E-Ticket Bokori API",
    version: "1.0.0",
    documentation: "/api/health",
    timestamp: new Date().toISOString(),
  });
});

// Global error handler
app.use((error, req, res, next) => {
  console.error("Global error handler:", error);

  // Sequelize errors
  if (error.name === "SequelizeConnectionError") {
    return ApiResponse.serverError(res, "Koneksi database bermasalah");
  }

  if (error.name === "SequelizeValidationError") {
    const errors = error.errors.map((err) => ({
      field: err.path,
      message: err.message,
    }));
    return ApiResponse.validationError(res, errors);
  }

  // JWT errors
  if (error.name === "JsonWebTokenError") {
    return ApiResponse.unauthorized(res, "Token tidak valid");
  }

  if (error.name === "TokenExpiredError") {
    return ApiResponse.unauthorized(res, "Token sudah kadaluarsa");
  }

  // Syntax errors
  if (error instanceof SyntaxError && error.status === 400 && "body" in error) {
    return ApiResponse.badRequest(res, "Format JSON tidak valid");
  }

  // Default error
  return ApiResponse.serverError(
    res,
    "Terjadi kesalahan server yang tidak terduga"
  );
});

// 404 handler
app.use("*", (req, res) => {
  res.status(404).json({
    success: false,
    message: "Halaman tidak ditemukan",
    timestamp: new Date().toISOString(),
  });
});

// Start server
const startServer = async () => {
  try {
    // Connect to database
    await connectDB();

    // Setup automatic ticket expiration marking cron job
    // Runs every hour to mark expired tickets
    cron.schedule(
      "0 * * * *",
      async () => {
        console.log("⏰ [CRON] Checking for expired tickets...");
        try {
          const result = await TicketController.markExpiredTickets();
          if (result.success) {
            console.log(
              `⏰ [CRON] Expired tickets marked: ${result.expiredCount} tickets`
            );
          } else {
            console.error("⏰ [CRON] Mark expired failed:", result.error);
          }
        } catch (error) {
          console.error("⏰ [CRON] Mark expired error:", error);
        }
      },
      {
        scheduled: true,
        timezone: "Asia/Makassar", // Adjust timezone as needed
      }
    );

    // Setup automatic ticket cleanup cron job
    // Runs every day at 2:00 AM
    cron.schedule(
      "0 2 * * *",
      async () => {
        console.log("🧹 [CRON] Starting automatic ticket cleanup...");
        try {
          const result = await TicketController.runAutomaticCleanup();
          if (result.success) {
            console.log(
              `🧹 [CRON] Cleanup completed: ${result.deletedCount} tickets deleted`
            );
          } else {
            console.error("🧹 [CRON] Cleanup failed:", result.error);
          }
        } catch (error) {
          console.error("🧹 [CRON] Cleanup error:", error);
        }
      },
      {
        scheduled: true,
        timezone: "Asia/Makassar", // Adjust timezone as needed
      }
    );

    // Start listening
    app.listen(PORT, () => {
      console.log("🚀 ================================");
      console.log(`🚀 E-Ticket Bokori API Server`);
      console.log(`🚀 Environment: ${process.env.NODE_ENV || "development"}`);
      console.log(`🚀 Port: ${PORT}`);
      console.log(`🚀 URL: http://localhost:${PORT}`);
      console.log(`🚀 Health Check: http://localhost:${PORT}/api/health`);
      console.log("⏰ Automatic ticket expiration: Every hour");
      console.log("🧹 Automatic ticket cleanup: Daily at 2:00 AM");
      console.log("🚀 ================================");
    });
  } catch (error) {
    console.error("❌ Failed to start server:", error);
    process.exit(1);
  }
};

// Handle unhandled promise rejections
process.on("unhandledRejection", (err) => {
  console.error("❌ Unhandled Promise Rejection:", err);
  process.exit(1);
});

// Handle uncaught exceptions
process.on("uncaughtException", (err) => {
  console.error("❌ Uncaught Exception:", err);
  process.exit(1);
});

// Graceful shutdown
process.on("SIGTERM", () => {
  console.log("🛑 SIGTERM received. Shutting down gracefully...");
  process.exit(0);
});

process.on("SIGINT", () => {
  console.log("🛑 SIGINT received. Shutting down gracefully...");
  process.exit(0);
});

startServer();

module.exports = app;
