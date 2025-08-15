const { DataTypes } = require("sequelize");
const { sequelize } = require("../db");

const Schedule = sequelize.define(
  "Schedule",
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    departure_time: {
      type: DataTypes.TIME,
      allowNull: false,
      validate: {
        notEmpty: true,
      },
    },
    departure_date: {
      type: DataTypes.DATEONLY,
      allowNull: false,
      validate: {
        notEmpty: true,
        isDate: true,
      },
    },
    route_from: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: "Kendari",
      validate: {
        notEmpty: true,
      },
    },
    route_to: {
      type: DataTypes.STRING,
      allowNull: false,
      defaultValue: "Pulau Bokori",
      validate: {
        notEmpty: true,
      },
    },
    capacity: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 50,
      validate: {
        min: 1,
        max: 200,
      },
    },
    available_seats: {
      type: DataTypes.INTEGER,
      allowNull: false,
      validate: {
        min: 0,
      },
    },
    price: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
      defaultValue: 20000.0, // Harga per orang untuk >5 penumpang
      validate: {
        min: 0,
      },
    },
    status: {
      type: DataTypes.ENUM("active", "cancelled", "completed"),
      defaultValue: "active",
      allowNull: false,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    created_by: {
      type: DataTypes.INTEGER,
      allowNull: true,
      references: {
        model: "users",
        key: "id",
      },
    },
  },
  {
    tableName: "schedules",
    hooks: {
      beforeCreate: (schedule) => {
        if (!schedule.available_seats) {
          schedule.available_seats = schedule.capacity;
        }
      },
    },
  }
);

// Method untuk mengecek ketersediaan kursi
Schedule.prototype.hasAvailableSeats = function (requestedSeats = 1) {
  return this.available_seats >= requestedSeats;
};

// Method untuk mengurangi kursi yang tersedia
Schedule.prototype.bookSeats = async function (seatsToBook) {
  if (!this.hasAvailableSeats(seatsToBook)) {
    throw new Error("Kursi tidak mencukupi");
  }

  this.available_seats -= seatsToBook;
  await this.save();
  return this;
};

module.exports = Schedule;
