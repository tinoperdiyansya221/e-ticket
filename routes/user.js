const express = require("express");
const UserController = require("../controllers/userController");
const { authenticateToken, adminOnly } = require("../middleware/auth");
const {
  validateUserCreate,
  validateUserUpdate,
} = require("../middleware/validation");

const router = express.Router();

// Get all users (admin only)
router.get("/", authenticateToken, adminOnly, UserController.getAllUsers);

// Get user statistics (admin only)
router.get("/stats", authenticateToken, adminOnly, UserController.getUserStats);

// Get user by ID (admin only)
router.get("/:id", authenticateToken, adminOnly, UserController.getUserById);

// Create new user (admin only)
router.post(
  "/",
  authenticateToken,
  adminOnly,
  validateUserCreate,
  UserController.createUser
);

// Update user (admin only)
router.put(
  "/:id",
  authenticateToken,
  adminOnly,
  validateUserUpdate,
  UserController.updateUser
);

// Toggle user status (admin only)
router.patch(
  "/:id/toggle-status",
  authenticateToken,
  adminOnly,
  UserController.toggleUserStatus
);

// Delete user (admin only)
router.delete("/:id", authenticateToken, adminOnly, UserController.deleteUser);

module.exports = router;
