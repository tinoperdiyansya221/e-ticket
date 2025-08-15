const { DataTypes } = require("sequelize");
const { sequelize } = require("../db");

const PaymentConfig = sequelize.define(
  "PaymentConfig",
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    payment_type: {
      type: DataTypes.ENUM("bank_transfer", "qr_code"),
      allowNull: false,
    },
    provider_name: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    account_number: {
      type: DataTypes.STRING,
      allowNull: true, // Untuk bank transfer
    },
    account_name: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    qr_code_data: {
      type: DataTypes.TEXT,
      allowNull: true, // Untuk QR code (base64 atau URL)
    },
    qr_code_image: {
      type: DataTypes.TEXT, // Menyimpan base64 gambar QR code
      allowNull: true,
    },
    is_active: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
    },
    instructions: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
  },
  {
    tableName: "payment_configs",
    timestamps: true,
    createdAt: "created_at",
    updatedAt: "updated_at",
  }
);

module.exports = PaymentConfig;
