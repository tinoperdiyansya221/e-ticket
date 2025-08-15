const { DataTypes } = require("sequelize");
const { sequelize } = require("../db");
const QRCode = require("qrcode");
const dayjs = require("dayjs");

const Ticket = sequelize.define(
  "Ticket",
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    ticket_code: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true,
    },
    passenger_name: {
      type: DataTypes.STRING,
      allowNull: false,
      validate: {
        notEmpty: true,
        len: [2, 100],
      },
    },
    passenger_phone: {
      type: DataTypes.STRING,
      allowNull: false,
      validate: {
        notEmpty: true,
        is: /^[0-9+\-\s()]+$/,
      },
    },
    passenger_count: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 1,
      validate: {
        min: 1,
        max: 10,
      },
    },
    total_price: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
      validate: {
        min: 0,
      },
    },
    booking_date: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
    payment_status: {
      type: DataTypes.ENUM("pending", "paid", "cancelled", "refunded"),
      defaultValue: "pending",
      allowNull: false,
    },
    payment_method: {
      type: DataTypes.ENUM("qr_code", "bank_transfer", "cash_on_location"),
      allowNull: true,
    },
    // Tambahkan kolom baru
    payment_proof: {
      type: DataTypes.STRING, // Path file gambar bukti pembayaran
      allowNull: true,
    },
    payment_verified_by: {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: {
        model: "users",
        key: "id",
      },
    },
    payment_verified_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    cancelled_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    cancellation_reason: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    ticket_status: {
      type: DataTypes.ENUM("active", "used", "expired", "cancelled"),
      defaultValue: "active",
      allowNull: false,
    },
    qr_code: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    validated_at: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    validated_by: {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: {
        model: "users",
        key: "id",
      },
    },
    user_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: "users",
        key: "id",
      },
    },
    schedule_id: {
      type: DataTypes.INTEGER,
      allowNull: false,
      references: {
        model: "schedules",
        key: "id",
      },
    },
  },
  {
    tableName: "tickets",
    hooks: {
      beforeCreate: async (ticket) => {
        // Generate unique ticket code
        const timestamp = dayjs().format("YYYYMMDD");
        const randomNum = Math.floor(Math.random() * 10000)
          .toString()
          .padStart(4, "0");
        ticket.ticket_code = `BKR${timestamp}${randomNum}`;

        // Generate QR Code
        const qrData = {
          ticketCode: ticket.ticket_code,
          passengerName: ticket.passenger_name,
          passengerCount: ticket.passenger_count,
          scheduleId: ticket.schedule_id,
          bookingDate: ticket.booking_date,
        };

        try {
          ticket.qr_code = await QRCode.toDataURL(JSON.stringify(qrData));
        } catch (error) {
          console.error("Error generating QR code:", error);
          throw new Error("Gagal membuat QR code");
        }
      },
    },
  }
);

// Method untuk validasi tiket
Ticket.prototype.validateTicket = async function (validatorUserId) {
  if (this.ticket_status === "used") {
    throw new Error("Tiket sudah pernah digunakan");
  }

  if (this.ticket_status === "expired") {
    throw new Error("Tiket sudah kadaluarsa");
  }

  if (this.ticket_status === "cancelled") {
    throw new Error("Tiket sudah dibatalkan");
  }

  if (this.payment_status !== "paid") {
    throw new Error("Tiket belum dibayar");
  }

  this.ticket_status = "used";
  this.validated_at = new Date();
  this.validated_by = validatorUserId;

  await this.save();
  return this;
};

// Method untuk mengecek apakah tiket masih valid
Ticket.prototype.isValid = function () {
  return this.ticket_status === "active" && this.payment_status === "paid";
};

module.exports = Ticket;
