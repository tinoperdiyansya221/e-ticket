const express = require("express");
const PaymentConfigController = require("../controllers/paymentConfigController");
const { authenticateToken, adminOnly } = require("../middleware/auth");

const router = express.Router();

// Public routes (for getting active payment configs)
router.get("/active", PaymentConfigController.getActiveConfigs);

// Protected admin routes
router.use(authenticateToken);
router.use(adminOnly);

// Admin routes for managing payment configurations
router.get("/", PaymentConfigController.getAllConfigs);
router.get("/:id", PaymentConfigController.getConfigById);
router.post("/", PaymentConfigController.createConfig);
router.put("/:id", PaymentConfigController.updateConfig);
router.delete("/:id", PaymentConfigController.deleteConfig);
router.patch("/:id/toggle", PaymentConfigController.toggleStatus);

module.exports = router;
