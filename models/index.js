const User = require("./User");
const Schedule = require("./Schedule");
const Ticket = require("./Ticket");
const PaymentConfig = require("./PaymentConfig");

// Define associations
// User has many Tickets
User.hasMany(Ticket, {
  foreignKey: "user_id",
  as: "tickets",
  onDelete: "CASCADE",
});

// Ticket belongs to User
Ticket.belongsTo(User, {
  foreignKey: "user_id",
  as: "user",
});

// Schedule has many Tickets
Schedule.hasMany(Ticket, {
  foreignKey: "schedule_id",
  as: "tickets",
  onDelete: "CASCADE",
});

// Ticket belongs to Schedule
Ticket.belongsTo(Schedule, {
  foreignKey: "schedule_id",
  as: "schedule",
});

// Ticket belongs to User (validator)
Ticket.belongsTo(User, {
  foreignKey: "validated_by",
  as: "validator",
});

// Ticket belongs to User (payment verifier)
Ticket.belongsTo(User, {
  foreignKey: "payment_verified_by",
  as: "payment_verifier",
});

module.exports = {
  User,
  Schedule,
  Ticket,
  PaymentConfig,
};
