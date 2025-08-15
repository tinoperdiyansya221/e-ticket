const express = require("express");
const TicketController = require("../controllers/ticketController");
const {
  authenticateToken,
  staffOnly,
  adminOnly,
} = require("../middleware/auth");
const {
  validateTicketBooking,
  validateTicketValidation,
} = require("../middleware/validation");
const { uploadPaymentProof } = require("../middleware/upload");

const router = express.Router();

// User routes (authenticated)
router.post(
  "/book",
  authenticateToken,
  validateTicketBooking,
  TicketController.bookTicket
);
router.get("/my-tickets", authenticateToken, TicketController.getUserTickets);
router.get("/:id", authenticateToken, TicketController.getTicketById);
router.get("/:id/download", authenticateToken, TicketController.downloadTicket);
router.put("/:id/cancel", authenticateToken, TicketController.cancelTicket);
router.put(
  "/:id/payment",
  authenticateToken,
  TicketController.updatePaymentStatus
);
router.post(
  "/:id/upload-payment-proof",
  authenticateToken,
  uploadPaymentProof,
  TicketController.uploadPaymentProof
);
router.delete("/:id", authenticateToken, TicketController.deleteTicket);

// Staff routes (petugas & admin)
router.get(
  "/code/:code",
  authenticateToken,
  staffOnly,
  TicketController.getTicketByCode
);
router.post(
  "/validate",
  authenticateToken,
  staffOnly,
  validateTicketValidation,
  TicketController.validateTicket
);
router.post(
  "/cash-payment",
  authenticateToken,
  staffOnly,
  TicketController.processCashPayment
);
router.get(
  "/staff/stats",
  authenticateToken,
  staffOnly,
  TicketController.getStaffStats
);
router.get(
  "/staff/today",
  authenticateToken,
  staffOnly,
  TicketController.getTodayTickets
);

// Admin routes
router.get(
  "/admin/all",
  authenticateToken,
  adminOnly,
  TicketController.getAllTickets
);
router.get(
  "/admin/stats",
  authenticateToken,
  adminOnly,
  TicketController.getTicketStats
);
router.get(
  "/admin/analytics",
  authenticateToken,
  adminOnly,
  TicketController.getAnalytics
);
router.put(
  "/:id/payment-status",
  authenticateToken,
  adminOnly,
  TicketController.adminUpdatePaymentStatus
);
router.delete(
  "/admin/cleanup",
  authenticateToken,
  adminOnly,
  TicketController.bulkDeleteCancelledTickets
);
router.delete(
  "/admin/cleanup-expired",
  authenticateToken,
  adminOnly,
  TicketController.cleanupExpiredTickets
);
router.delete(
  "/admin/:id",
  authenticateToken,
  adminOnly,
  TicketController.adminDeleteTicket
);

module.exports = router;
