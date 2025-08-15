const express = require("express");
const AuthController = require("../controllers/authController");
const { authenticateToken, adminOnly } = require("../middleware/auth");
const {
  validateUserRegistration,
  validateUserLogin,
} = require("../middleware/validation");

const router = express.Router();

// Public routes
router.post("/register", validateUserRegistration, AuthController.register);
router.post("/login", validateUserLogin, AuthController.login);

// Protected routes
router.get("/profile", authenticateToken, AuthController.getProfile);
router.put("/profile", authenticateToken, AuthController.updateProfile);
router.put(
  "/change-password",
  authenticateToken,
  AuthController.changePassword
);

// Admin routes
router.get(
  "/admin/stats",
  authenticateToken,
  adminOnly,
  AuthController.getUserStats
);

module.exports = router;
