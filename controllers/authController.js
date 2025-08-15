const { User } = require("../models");
const { generateAccessToken, generateRefreshToken } = require("../utils/jwt");
const ApiResponse = require("../utils/response");

class AuthController {
  // Register user baru
  static async register(req, res) {
    try {
      const { name, phone, password, role = "user" } = req.body;

      // Cek apakah nomor HP sudah terdaftar
      const existingUser = await User.findOne({ where: { phone } });
      if (existingUser) {
        return ApiResponse.conflict(res, "Nomor HP sudah terdaftar");
      }

      // Buat user baru
      const user = await User.create({
        name,
        phone,
        password,
        role,
      });

      // Generate tokens
      const accessToken = generateAccessToken(user);
      const refreshToken = generateRefreshToken(user);

      const responseData = {
        user: user.toSafeObject(),
        tokens: {
          accessToken,
          refreshToken,
        },
      };

      return ApiResponse.created(res, responseData, "Registrasi berhasil");
    } catch (error) {
      console.error("Register error:", error);

      if (error.name === "SequelizeValidationError") {
        const errors = error.errors.map((err) => ({
          field: err.path,
          message: err.message,
        }));
        return ApiResponse.validationError(res, errors);
      }

      if (error.name === "SequelizeUniqueConstraintError") {
        return ApiResponse.conflict(res, "Nomor HP sudah terdaftar");
      }

      return ApiResponse.serverError(res, "Gagal melakukan registrasi");
    }
  }

  // Login user
  static async login(req, res) {
    try {
      const { phone, password } = req.body;

      // Cari user berdasarkan nomor HP
      const user = await User.findOne({ where: { phone } });
      if (!user) {
        return ApiResponse.unauthorized(res, "Nomor HP atau password salah");
      }

      // Cek apakah user aktif
      if (!user.isActive) {
        return ApiResponse.forbidden(res, "Akun Anda telah dinonaktifkan");
      }

      // Validasi password
      const isValidPassword = await user.validatePassword(password);
      if (!isValidPassword) {
        return ApiResponse.unauthorized(res, "Nomor HP atau password salah");
      }

      // Generate tokens
      const accessToken = generateAccessToken(user);
      const refreshToken = generateRefreshToken(user);

      const responseData = {
        user: user.toSafeObject(),
        tokens: {
          accessToken,
          refreshToken,
        },
      };

      return ApiResponse.success(res, responseData, "Login berhasil");
    } catch (error) {
      console.error("Login error:", error);
      return ApiResponse.serverError(res, "Gagal melakukan login");
    }
  }

  // Get user profile
  static async getProfile(req, res) {
    try {
      const user = req.user;
      return ApiResponse.success(res, user, "Profil berhasil diambil");
    } catch (error) {
      console.error("Get profile error:", error);
      return ApiResponse.serverError(res, "Gagal mengambil profil");
    }
  }

  // Update user profile
  static async updateProfile(req, res) {
    try {
      const userId = req.user.id;
      const { name, phone } = req.body;

      // Cek apakah nomor HP sudah digunakan user lain
      if (phone) {
        const existingUser = await User.findOne({
          where: {
            phone,
            id: { [require("sequelize").Op.ne]: userId },
          },
        });

        if (existingUser) {
          return ApiResponse.conflict(res, "Nomor HP sudah digunakan");
        }
      }

      // Update user
      const [updatedRowsCount] = await User.update(
        { name, phone },
        { where: { id: userId } }
      );

      if (updatedRowsCount === 0) {
        return ApiResponse.notFound(res, "User tidak ditemukan");
      }

      // Ambil data user yang sudah diupdate
      const updatedUser = await User.findByPk(userId, {
        attributes: { exclude: ["password"] },
      });

      return ApiResponse.updated(
        res,
        updatedUser,
        "Profil berhasil diperbarui"
      );
    } catch (error) {
      console.error("Update profile error:", error);

      if (error.name === "SequelizeValidationError") {
        const errors = error.errors.map((err) => ({
          field: err.path,
          message: err.message,
        }));
        return ApiResponse.validationError(res, errors);
      }

      return ApiResponse.serverError(res, "Gagal memperbarui profil");
    }
  }

  // Change password
  static async changePassword(req, res) {
    try {
      const userId = req.user.id;
      const { currentPassword, newPassword } = req.body;

      // Ambil user dengan password
      const user = await User.findByPk(userId);
      if (!user) {
        return ApiResponse.notFound(res, "User tidak ditemukan");
      }

      // Validasi password lama
      const isValidPassword = await user.validatePassword(currentPassword);
      if (!isValidPassword) {
        return ApiResponse.unauthorized(res, "Password lama tidak benar");
      }

      // Update password
      await user.update({ password: newPassword });

      return ApiResponse.success(res, null, "Password berhasil diubah");
    } catch (error) {
      console.error("Change password error:", error);
      return ApiResponse.serverError(res, "Gagal mengubah password");
    }
  }

  // Get user statistics (admin only)
  static async getUserStats(req, res) {
    try {
      const totalUsers = await User.count();
      const activeUsers = await User.count({ where: { is_active: 1 } });

      // Get users created this week
      const oneWeekAgo = new Date();
      oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
      const newThisWeek = await User.count({
        where: {
          created_at: {
            [require("sequelize").Op.gte]: oneWeekAgo,
          },
        },
      });

      const stats = {
        total: totalUsers,
        active: activeUsers,
        newThisWeek: newThisWeek,
      };

      return ApiResponse.success(
        res,
        { stats },
        "Statistik user berhasil diambil"
      );
    } catch (error) {
      console.error("Get user stats error:", error);
      return ApiResponse.serverError(res, "Gagal mengambil statistik user");
    }
  }
}

module.exports = AuthController;
