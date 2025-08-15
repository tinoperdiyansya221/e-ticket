const { body, param, validationResult } = require("express-validator");

// Middleware untuk menangani hasil validasi
const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: "Data tidak valid",
      errors: errors.array().map((error) => ({
        field: error.path,
        message: error.msg,
        value: error.value,
      })),
    });
  }
  next();
};

// Validasi untuk registrasi user
const validateUserRegistration = [
  body("name")
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage("Nama harus antara 2-100 karakter")
    .matches(/^[a-zA-Z\s]+$/)
    .withMessage("Nama hanya boleh berisi huruf dan spasi"),

  body("phone")
    .trim()
    .isMobilePhone("id-ID")
    .withMessage("Nomor HP tidak valid")
    .isLength({ min: 10, max: 15 })
    .withMessage("Nomor HP harus antara 10-15 digit"),

  body("password")
    .isLength({ min: 6 })
    .withMessage("Password minimal 6 karakter")
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
    .withMessage(
      "Password harus mengandung huruf kecil, huruf besar, dan angka"
    ),

  handleValidationErrors,
];

// Validasi untuk login
const validateUserLogin = [
  body("phone").trim().notEmpty().withMessage("Nomor HP diperlukan"),

  body("password").notEmpty().withMessage("Password diperlukan"),

  handleValidationErrors,
];

// Validasi untuk booking tiket
const validateTicketBooking = [
  body("passenger_name")
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage("Nama penumpang harus antara 2-100 karakter")
    .matches(/^[a-zA-Z\s]+$/)
    .withMessage("Nama penumpang hanya boleh berisi huruf dan spasi"),

  body("passenger_phone")
    .trim()
    .isMobilePhone("id-ID")
    .withMessage("Nomor HP penumpang tidak valid"),

  body("passenger_count")
    .isInt({ min: 1, max: 10 })
    .withMessage("Jumlah penumpang harus antara 1-10 orang"),

  body("schedule_id").isInt({ min: 1 }).withMessage("ID jadwal tidak valid"),

  body("payment_method")
    .optional()
    .isIn(["qr_code", "bank_transfer", "cash_on_location"])
    .withMessage("Metode pembayaran tidak valid"),

  handleValidationErrors,
];

// Validasi untuk membuat jadwal
const validateScheduleCreation = [
  body("departure_time")
    .matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/)
    .withMessage("Format waktu keberangkatan tidak valid (HH:MM)"),

  body("departure_date")
    .isISO8601()
    .withMessage("Format tanggal keberangkatan tidak valid (YYYY-MM-DD)")
    .custom((value) => {
      const today = new Date();
      const departureDate = new Date(value);
      if (departureDate < today) {
        throw new Error("Tanggal keberangkatan tidak boleh di masa lalu");
      }
      return true;
    }),

  body("capacity")
    .optional()
    .isInt({ min: 1, max: 200 })
    .withMessage("Kapasitas harus antara 1-200 penumpang"),

  body("price")
    .optional()
    .isFloat({ min: 0 })
    .withMessage("Harga harus berupa angka positif"),

  body("route_from")
    .optional()
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage("Rute asal harus antara 2-100 karakter"),

  body("route_to")
    .optional()
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage("Rute tujuan harus antara 2-100 karakter"),

  handleValidationErrors,
];

// Validasi untuk update jadwal
const validateScheduleUpdate = [
  param("id").isInt({ min: 1 }).withMessage("ID jadwal tidak valid"),

  body("departure_time")
    .optional()
    .matches(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/)
    .withMessage("Format waktu keberangkatan tidak valid (HH:MM)"),

  body("departure_date")
    .optional()
    .isISO8601()
    .withMessage("Format tanggal keberangkatan tidak valid (YYYY-MM-DD)"),

  body("capacity")
    .optional()
    .isInt({ min: 1, max: 200 })
    .withMessage("Kapasitas harus antara 1-200 penumpang"),

  body("price")
    .optional()
    .isFloat({ min: 0 })
    .withMessage("Harga harus berupa angka positif"),

  body("status")
    .optional()
    .isIn(["active", "cancelled", "completed"])
    .withMessage("Status harus salah satu dari: active, cancelled, completed"),

  handleValidationErrors,
];

// Validasi untuk validasi tiket
const validateTicketValidation = [
  body("ticket_code")
    .trim()
    .notEmpty()
    .withMessage("Kode tiket diperlukan")
    .matches(/^BKR\d{8}\d{4}$/)
    .withMessage("Format kode tiket tidak valid"),

  handleValidationErrors,
];

// Validasi untuk membuat user baru (admin)
const validateUserCreate = [
  body("name")
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage("Nama harus antara 2-100 karakter")
    .matches(/^[a-zA-Z\s]+$/)
    .withMessage("Nama hanya boleh berisi huruf dan spasi"),

  body("phone")
    .trim()
    .isMobilePhone("id-ID")
    .withMessage("Nomor HP tidak valid")
    .isLength({ min: 10, max: 15 })
    .withMessage("Nomor HP harus antara 10-15 digit"),

  body("password")
    .isLength({ min: 6 })
    .withMessage("Password minimal 6 karakter"),

  body("role")
    .optional()
    .isIn(["user", "petugas", "admin"])
    .withMessage("Role harus salah satu dari: user, petugas, admin"),

  handleValidationErrors,
];

// Validasi untuk update user (admin)
const validateUserUpdate = [
  param("id").isInt({ min: 1 }).withMessage("ID user tidak valid"),

  body("name")
    .optional()
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage("Nama harus antara 2-100 karakter")
    .matches(/^[a-zA-Z\s]+$/)
    .withMessage("Nama hanya boleh berisi huruf dan spasi"),

  body("phone")
    .optional()
    .trim()
    .isMobilePhone("id-ID")
    .withMessage("Nomor HP tidak valid")
    .isLength({ min: 10, max: 15 })
    .withMessage("Nomor HP harus antara 10-15 digit"),

  body("role")
    .optional()
    .isIn(["user", "petugas", "admin"])
    .withMessage("Role harus salah satu dari: user, petugas, admin"),

  body("isActive")
    .optional()
    .isBoolean()
    .withMessage("Status aktif harus berupa boolean"),

  handleValidationErrors,
];

module.exports = {
  handleValidationErrors,
  validateUserRegistration,
  validateUserLogin,
  validateTicketBooking,
  validateScheduleCreation,
  validateScheduleUpdate,
  validateTicketValidation,
  validateUserCreate,
  validateUserUpdate,
};
