const express = require("express");
const ScheduleController = require("../controllers/scheduleController");
const { authenticateToken, adminOnly, staffOnly } = require("../middleware/auth");
const {
  validateScheduleCreation,
  validateScheduleUpdate,
} = require("../middleware/validation");

const router = express.Router();

// Public routes
router.get("/", ScheduleController.getAllSchedules);
router.get("/:id", ScheduleController.getScheduleById);

// User schedule management routes (protected)
router.get(
  "/user/my-schedules",
  authenticateToken,
  ScheduleController.getUserSchedules
);
router.post(
  "/user",
  authenticateToken,
  validateScheduleCreation,
  ScheduleController.createUserSchedule
);
router.put(
  "/user/:id",
  authenticateToken,
  validateScheduleUpdate,
  ScheduleController.updateUserSchedule
);
router.delete(
  "/user/:id",
  authenticateToken,
  ScheduleController.deleteUserSchedule
);

// Admin only routes
router.post(
  "/",
  authenticateToken,
  adminOnly,
  validateScheduleCreation,
  ScheduleController.createSchedule
);
router.put(
  "/:id",
  authenticateToken,
  adminOnly,
  validateScheduleUpdate,
  ScheduleController.updateSchedule
);
router.delete(
  "/:id",
  authenticateToken,
  adminOnly,
  ScheduleController.deleteSchedule
);
router.delete(
  "/bulk/delete",
  authenticateToken,
  adminOnly,
  ScheduleController.bulkDeleteSchedules
);
router.get(
  "/admin/stats",
  authenticateToken,
  adminOnly,
  ScheduleController.getScheduleStats
);
router.get(
  "/staff/stats",
  authenticateToken,
  staffOnly,
  ScheduleController.getStaffScheduleStats
);

module.exports = router;
