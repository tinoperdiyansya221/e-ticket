const { User } = require("../models");
const ApiResponse = require("../utils/response");
const { Op } = require("sequelize");

class UserController {
  // Get all users with filtering by role
  static async getAllUsers(req, res) {
    try {
      const { role, search, page = 1, limit = 10, isActive } = req.query;
      const offset = (page - 1) * limit;

      // Build where clause
      const whereClause = {};

      if (role && role !== "all") {
        whereClause.role = role;
      }

      if (search) {
        whereClause[Op.or] = [
          { name: { [Op.like]: `%${search}%` } },
          { phone: { [Op.like]: `%${search}%` } },
        ];
      }

      if (isActive !== undefined) {
        whereClause.isActive = isActive === "true";
      }

      const { count, rows: users } = await User.findAndCountAll({
        where: whereClause,
        attributes: [
          "id",
          "name",
          "phone",
          "role",
          "isActive",
          "createdAt",
          "updatedAt",
        ],
        order: [["createdAt", "DESC"]],
        limit: parseInt(limit),
        offset: parseInt(offset),
      });

      const totalPages = Math.ceil(count / limit);

      const responseData = {
        users,
        pagination: {
          currentPage: parseInt(page),
          totalPages,
          totalItems: count,
          itemsPerPage: parseInt(limit),
        },
      };

      return ApiResponse.success(
        res,
        responseData,
        "Data user berhasil diambil"
      );
    } catch (error) {
      console.error("Get all users error:", error);
      return ApiResponse.serverError(res, "Gagal mengambil data user");
    }
  }

  // Get user by ID
  static async getUserById(req, res) {
    try {
      const { id } = req.params;

      const user = await User.findByPk(id, {
        attributes: [
          "id",
          "name",
          "phone",
          "role",
          "isActive",
          "createdAt",
          "updatedAt",
        ],
      });

      if (!user) {
        return ApiResponse.notFound(res, "User tidak ditemukan");
      }

      return ApiResponse.success(res, { user }, "Data user berhasil diambil");
    } catch (error) {
      console.error("Get user by ID error:", error);
      return ApiResponse.serverError(res, "Gagal mengambil data user");
    }
  }

  // Create new user (petugas)
  static async createUser(req, res) {
    try {
      const { name, phone, password, role = "petugas" } = req.body;

      // Validate required fields
      if (!name || !phone || !password) {
        return ApiResponse.badRequest(
          res,
          "Nama, nomor HP, dan password wajib diisi"
        );
      }

      // Check if phone already exists
      const existingUser = await User.findOne({ where: { phone } });
      if (existingUser) {
        return ApiResponse.conflict(res, "Nomor HP sudah terdaftar");
      }

      // Validate role
      const allowedRoles = ["user", "petugas", "admin"];
      if (!allowedRoles.includes(role)) {
        return ApiResponse.badRequest(res, "Role tidak valid");
      }

      // Create new user
      const user = await User.create({
        name,
        phone,
        password,
        role,
        isActive: true,
      });

      const responseData = {
        user: {
          id: user.id,
          name: user.name,
          phone: user.phone,
          role: user.role,
          isActive: user.isActive,
          createdAt: user.createdAt,
          updatedAt: user.updatedAt,
        },
      };

      return ApiResponse.created(res, responseData, "User berhasil dibuat");
    } catch (error) {
      console.error("Create user error:", error);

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

      return ApiResponse.serverError(res, "Gagal membuat user");
    }
  }

  // Update user
  static async updateUser(req, res) {
    try {
      const { id } = req.params;
      const { name, phone, role, isActive } = req.body;

      const user = await User.findByPk(id);
      if (!user) {
        return ApiResponse.notFound(res, "User tidak ditemukan");
      }

      // Check if phone already exists (exclude current user)
      if (phone && phone !== user.phone) {
        const existingUser = await User.findOne({
          where: {
            phone,
            id: { [Op.ne]: id },
          },
        });
        if (existingUser) {
          return ApiResponse.conflict(
            res,
            "Nomor HP sudah digunakan user lain"
          );
        }
      }

      // Validate role if provided
      if (role) {
        const allowedRoles = ["user", "petugas", "admin"];
        if (!allowedRoles.includes(role)) {
          return ApiResponse.badRequest(res, "Role tidak valid");
        }
      }

      // Update user
      const updateData = {};
      if (name !== undefined) updateData.name = name;
      if (phone !== undefined) updateData.phone = phone;
      if (role !== undefined) updateData.role = role;
      if (isActive !== undefined) updateData.isActive = isActive;

      await user.update(updateData);

      const responseData = {
        user: {
          id: user.id,
          name: user.name,
          phone: user.phone,
          role: user.role,
          isActive: user.isActive,
          createdAt: user.createdAt,
          updatedAt: user.updatedAt,
        },
      };

      return ApiResponse.success(res, responseData, "User berhasil diupdate");
    } catch (error) {
      console.error("Update user error:", error);

      if (error.name === "SequelizeValidationError") {
        const errors = error.errors.map((err) => ({
          field: err.path,
          message: err.message,
        }));
        return ApiResponse.validationError(res, errors);
      }

      if (error.name === "SequelizeUniqueConstraintError") {
        return ApiResponse.conflict(res, "Nomor HP sudah digunakan user lain");
      }

      return ApiResponse.serverError(res, "Gagal mengupdate user");
    }
  }

  // Delete user
  static async deleteUser(req, res) {
    try {
      const { id } = req.params;

      const user = await User.findByPk(id);
      if (!user) {
        return ApiResponse.notFound(res, "User tidak ditemukan");
      }

      // Prevent deleting admin users
      if (user.role === "admin") {
        return ApiResponse.forbidden(res, "Tidak dapat menghapus user admin");
      }

      // Prevent self-deletion
      if (user.id === req.user.id) {
        return ApiResponse.forbidden(res, "Tidak dapat menghapus akun sendiri");
      }

      await user.destroy();

      return ApiResponse.success(res, null, "User berhasil dihapus");
    } catch (error) {
      console.error("Delete user error:", error);
      return ApiResponse.serverError(res, "Gagal menghapus user");
    }
  }

  // Toggle user status (activate/deactivate)
  static async toggleUserStatus(req, res) {
    try {
      const { id } = req.params;

      const user = await User.findByPk(id);
      if (!user) {
        return ApiResponse.notFound(res, "User tidak ditemukan");
      }

      // Prevent deactivating admin users
      if (user.role === "admin" && user.isActive) {
        return ApiResponse.forbidden(
          res,
          "Tidak dapat menonaktifkan user admin"
        );
      }

      // Prevent self-deactivation
      if (user.id === req.user.id && user.isActive) {
        return ApiResponse.forbidden(
          res,
          "Tidak dapat menonaktifkan akun sendiri"
        );
      }

      await user.update({ isActive: !user.isActive });

      const responseData = {
        user: {
          id: user.id,
          name: user.name,
          phone: user.phone,
          role: user.role,
          isActive: user.isActive,
          createdAt: user.createdAt,
          updatedAt: user.updatedAt,
        },
      };

      const message = user.isActive
        ? "User berhasil diaktifkan"
        : "User berhasil dinonaktifkan";
      return ApiResponse.success(res, responseData, message);
    } catch (error) {
      console.error("Toggle user status error:", error);
      return ApiResponse.serverError(res, "Gagal mengubah status user");
    }
  }

  // Get user statistics
  static async getUserStats(req, res) {
    try {
      const totalUsers = await User.count();
      const activeUsers = await User.count({ where: { isActive: true } });
      const inactiveUsers = await User.count({ where: { isActive: false } });

      const usersByRole = await User.findAll({
        attributes: [
          "role",
          [User.sequelize.fn("COUNT", User.sequelize.col("id")), "count"],
        ],
        group: ["role"],
      });

      const roleStats = usersByRole.reduce((acc, item) => {
        acc[item.role] = parseInt(item.dataValues.count);
        return acc;
      }, {});

      const responseData = {
        total: totalUsers,
        active: activeUsers,
        inactive: inactiveUsers,
        byRole: {
          admin: roleStats.admin || 0,
          petugas: roleStats.petugas || 0,
          user: roleStats.user || 0,
        },
      };

      return ApiResponse.success(
        res,
        responseData,
        "Statistik user berhasil diambil"
      );
    } catch (error) {
      console.error("Get user stats error:", error);
      return ApiResponse.serverError(res, "Gagal mengambil statistik user");
    }
  }
}

module.exports = UserController;
