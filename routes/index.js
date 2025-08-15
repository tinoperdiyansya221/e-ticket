const express = require("express");
const authRoutes = require("./auth");
const scheduleRoutes = require("./schedule");
const ticketRoutes = require("./ticket");
const paymentConfigRoutes = require("./paymentConfig");
const userRoutes = require("./user");

const router = express.Router();

// Health check endpoint
router.get("/health", (req, res) => {
  res.json({
    success: true,
    message: "E-Ticket Bokori API is running",
    timestamp: new Date().toISOString(),
    version: "1.0.0",
  });
});

// API routes
router.use("/auth", authRoutes);
router.use("/schedule", scheduleRoutes);
router.use("/tickets", ticketRoutes);
router.use("/payment-configs", paymentConfigRoutes);
router.use("/users", userRoutes);

// 404 handler for API routes
router.use("*", (req, res) => {
  res.status(404).json({
    success: false,
    message: "Endpoint tidak ditemukan",
    timestamp: new Date().toISOString(),
  });
});

module.exports = router;
