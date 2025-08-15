const { PaymentConfig } = require("../models");
const ApiResponse = require("../utils/response");
const { Op } = require("sequelize");

class PaymentConfigController {
  // Get all payment configurations
  static async getAllConfigs(req, res) {
    try {
      const configs = await PaymentConfig.findAll({
        order: [
          ["payment_type", "ASC"],
          ["provider_name", "ASC"],
        ],
      });

      return ApiResponse.success(
        res,
        configs,
        "Payment configurations retrieved successfully"
      );
    } catch (error) {
      console.error("Get payment configs error:", error);
      return ApiResponse.error(
        res,
        "Failed to retrieve payment configurations"
      );
    }
  }

  // Get active payment configurations (for public use)
  static async getActiveConfigs(req, res) {
    try {
      const configs = await PaymentConfig.findAll({
        where: { is_active: true },
        order: [
          ["payment_type", "ASC"],
          ["provider_name", "ASC"],
        ],
      });

      return ApiResponse.success(
        res,
        configs,
        "Active payment configurations retrieved successfully"
      );
    } catch (error) {
      console.error("Get active payment configs error:", error);
      return ApiResponse.error(
        res,
        "Failed to retrieve payment configurations"
      );
    }
  }

  // Get payment configuration by ID
  static async getConfigById(req, res) {
    try {
      const { id } = req.params;

      const config = await PaymentConfig.findByPk(id);

      if (!config) {
        return ApiResponse.notFound(res, "Payment configuration not found");
      }

      return ApiResponse.success(
        res,
        config,
        "Payment configuration retrieved successfully"
      );
    } catch (error) {
      console.error("Get payment config error:", error);
      return ApiResponse.error(res, "Failed to retrieve payment configuration");
    }
  }

  // Create new payment configuration
  // Tambahkan di bagian createConfig dan updateConfig
  static async createConfig(req, res) {
    try {
      console.log("Create payment config request body:", req.body);

      const {
        payment_type,
        provider_name,
        account_number,
        account_name,
        qr_code_data,
        qr_code_image, // Tambahan untuk gambar QR
        is_active = true,
        instructions,
      } = req.body;

      // Validation
      if (!payment_type || !provider_name) {
        console.log("Validation failed: payment_type or provider_name missing");
        return ApiResponse.badRequest(
          res,
          "Payment type and provider name are required"
        );
      }

      if (payment_type === "bank_transfer") {
        if (!account_number || !account_name) {
          return ApiResponse.badRequest(
            res,
            "Account number and account name are required for bank transfer"
          );
        }
      }

      if (payment_type === "qr_code") {
        console.log(
          "QR code validation - qr_code_image:",
          !!qr_code_image,
          "account_name:",
          account_name
        );
        if (!qr_code_image) {
          console.log("Validation failed: QR code image missing");
          return ApiResponse.badRequest(
            res,
            "QR code image is required for QR code payment"
          );
        }
        // Untuk QRIS DANA Bisnis, account_name akan digunakan sebagai nama merchant
        if (!account_name) {
          console.log("Validation failed: Merchant name missing");
          return ApiResponse.badRequest(
            res,
            "Merchant name (account_name) is required for QR code payment"
          );
        }
      }

      const config = await PaymentConfig.create({
        payment_type,
        provider_name,
        account_number:
          payment_type === "bank_transfer" ? account_number : null,
        account_name,
        qr_code_data: payment_type === "qr_code" ? qr_code_data : null,
        qr_code_image: payment_type === "qr_code" ? qr_code_image : null,
        is_active,
        instructions,
      });

      return ApiResponse.success(
        res,
        config,
        "Payment configuration created successfully",
        201
      );
    } catch (error) {
      console.error("Create payment config error:", error);
      return ApiResponse.error(res, "Failed to create payment configuration");
    }
  }

  // Update payment configuration
  static async updateConfig(req, res) {
    try {
      const { id } = req.params;
      const {
        payment_type,
        provider_name,
        account_number,
        account_name,
        qr_code_data,
        qr_code_image,
        is_active,
        instructions,
      } = req.body;

      const config = await PaymentConfig.findByPk(id);

      if (!config) {
        return ApiResponse.notFound(res, "Payment configuration not found");
      }

      // Validation
      if (payment_type && payment_type === "bank_transfer") {
        if (!account_number || !account_name) {
          return ApiResponse.badRequest(
            res,
            "Account number and account name are required for bank transfer"
          );
        }
      }

      if (payment_type && payment_type === "qr_code") {
        if (!qr_code_image && !config.qr_code_image) {
          return ApiResponse.badRequest(
            res,
            "QR code image is required for QR code payment"
          );
        }
        if (!account_name) {
          return ApiResponse.badRequest(
            res,
            "Merchant name (account_name) is required for QR code payment"
          );
        }
      }

      const updatedPaymentType = payment_type || config.payment_type;

      await config.update({
        payment_type: updatedPaymentType,
        provider_name: provider_name || config.provider_name,
        account_number:
          updatedPaymentType === "bank_transfer"
            ? account_number !== undefined
              ? account_number
              : config.account_number
            : null,
        account_name: account_name || config.account_name,
        qr_code_data:
          updatedPaymentType === "qr_code"
            ? qr_code_data !== undefined
              ? qr_code_data
              : config.qr_code_data
            : null,
        qr_code_image:
          updatedPaymentType === "qr_code"
            ? qr_code_image !== undefined
              ? qr_code_image
              : config.qr_code_image
            : null,
        is_active: is_active !== undefined ? is_active : config.is_active,
        instructions:
          instructions !== undefined ? instructions : config.instructions,
      });

      return ApiResponse.success(
        res,
        config,
        "Payment configuration updated successfully"
      );
    } catch (error) {
      console.error("Update payment config error:", error);
      return ApiResponse.error(res, "Failed to update payment configuration");
    }
  }

  // Delete payment configuration
  static async deleteConfig(req, res) {
    try {
      const { id } = req.params;

      const config = await PaymentConfig.findByPk(id);

      if (!config) {
        return ApiResponse.notFound(res, "Payment configuration not found");
      }

      await config.destroy();

      return ApiResponse.success(
        res,
        null,
        "Payment configuration deleted successfully"
      );
    } catch (error) {
      console.error("Delete payment config error:", error);
      return ApiResponse.error(res, "Failed to delete payment configuration");
    }
  }

  // Toggle payment configuration status
  static async toggleStatus(req, res) {
    try {
      const { id } = req.params;

      const config = await PaymentConfig.findByPk(id);

      if (!config) {
        return ApiResponse.notFound(res, "Payment configuration not found");
      }

      await config.update({
        is_active: !config.is_active,
      });

      return ApiResponse.success(
        res,
        config,
        `Payment configuration ${
          config.is_active ? "activated" : "deactivated"
        } successfully`
      );
    } catch (error) {
      console.error("Toggle payment config status error:", error);
      return ApiResponse.error(
        res,
        "Failed to toggle payment configuration status"
      );
    }
  }
}

module.exports = PaymentConfigController;
