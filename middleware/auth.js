const jwt = require("jsonwebtoken");
const { User } = require("../models");

// Middleware untuk autentikasi token
const authenticateToken = async (req, res, next) => {
  try {
    const authHeader = req.headers["authorization"];
    const token = authHeader && authHeader.split(" ")[1]; // Bearer TOKEN

    console.log("Auth Header:", authHeader);
    console.log("Token:", token ? "Present" : "Missing");

    if (!token) {
      console.log("No token provided");
      return res.status(401).json({
        success: false,
        message: "Token akses diperlukan",
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    console.log("Decoded token:", decoded);

    // Cari user berdasarkan ID dari token
    const user = await User.findByPk(decoded.userId, {
      attributes: { exclude: ["password"] },
    });

    console.log(
      "Found user:",
      user ? { id: user.id, name: user.name, role: user.role } : "Not found"
    );

    if (!user || !user.isActive) {
      console.log("User not found or inactive");
      return res.status(401).json({
        success: false,
        message: "Token tidak valid atau user tidak aktif",
      });
    }

    req.user = user;
    next();
  } catch (error) {
    if (error.name === "JsonWebTokenError") {
      return res.status(401).json({
        success: false,
        message: "Token tidak valid",
      });
    }

    if (error.name === "TokenExpiredError") {
      return res.status(401).json({
        success: false,
        message: "Token sudah kadaluarsa",
      });
    }

    console.error("Auth middleware error:", error);
    return res.status(500).json({
      success: false,
      message: "Terjadi kesalahan server",
    });
  }
};

// Middleware untuk otorisasi berdasarkan role
const authorizeRoles = (...roles) => {
  return (req, res, next) => {
    console.log("Checking roles:", roles);
    console.log("User role:", req.user ? req.user.role : "No user");

    if (!req.user) {
      console.log("User not authenticated in authorizeRoles");
      return res.status(401).json({
        success: false,
        message: "User tidak terautentikasi",
      });
    }

    if (!roles.includes(req.user.role)) {
      console.log(`Role ${req.user.role} not in allowed roles:`, roles);
      return res.status(403).json({
        success: false,
        message: "Akses ditolak. Role tidak sesuai",
      });
    }

    console.log("Role authorization passed");
    next();
  };
};

// Middleware untuk admin only
const adminOnly = authorizeRoles("admin");

// Middleware untuk petugas dan admin
const staffOnly = authorizeRoles("admin", "petugas");

module.exports = {
  authenticateToken,
  authorizeRoles,
  adminOnly,
  staffOnly,
};
