const { Schedule, Ticket } = require("../models");
const ApiResponse = require("../utils/response");
const { Op } = require("sequelize");
const dayjs = require("dayjs");

class ScheduleController {
  // Get all schedules (public)
  static async getAllSchedules(req, res) {
    try {
      const {
        page = 1,
        limit = 10,
        date,
        status = "active",
        sortBy = "departure_date",
        sortOrder = "ASC",
      } = req.query;

      const offset = (page - 1) * limit;
      const whereClause = { status };

      // Filter berdasarkan tanggal jika ada
      if (date) {
        whereClause.departure_date = date;
      } else {
        // Default hanya tampilkan jadwal hari ini dan ke depan
        whereClause.departure_date = {
          [Op.gte]: dayjs().format("YYYY-MM-DD"),
        };
      }

      const { count, rows: schedules } = await Schedule.findAndCountAll({
        where: whereClause,
        limit: parseInt(limit),
        offset: parseInt(offset),
        order: [[sortBy, sortOrder.toUpperCase()]],
        include: [
          {
            model: Ticket,
            as: "tickets",
            attributes: ["id", "passenger_count"],
            where: { payment_status: "paid" },
            required: false,
          },
        ],
      });

      // Hitung total penumpang yang sudah booking untuk setiap jadwal
      const schedulesWithBookingInfo = schedules.map((schedule) => {
        const totalBooked = schedule.tickets.reduce(
          (sum, ticket) => sum + ticket.passenger_count,
          0
        );

        const scheduleData = schedule.toJSON();
        delete scheduleData.tickets;

        return {
          ...scheduleData,
          total_booked: totalBooked,
          available_seats: schedule.capacity - totalBooked,
        };
      });

      const pagination = {
        page: parseInt(page),
        limit: parseInt(limit),
        total: count,
      };

      return ApiResponse.paginated(
        res,
        schedulesWithBookingInfo,
        pagination,
        "Jadwal berhasil diambil"
      );
    } catch (error) {
      console.error("Get schedules error:", error);
      return ApiResponse.serverError(res, "Gagal mengambil jadwal");
    }
  }

  // Get schedule by ID
  static async getScheduleById(req, res) {
    try {
      const { id } = req.params;

      const schedule = await Schedule.findByPk(id, {
        include: [
          {
            model: Ticket,
            as: "tickets",
            attributes: ["id", "passenger_count", "payment_status"],
          },
        ],
      });

      if (!schedule) {
        return ApiResponse.notFound(res, "Jadwal tidak ditemukan");
      }

      // Hitung total penumpang yang sudah booking
      const totalBooked = schedule.tickets
        .filter((ticket) => ticket.payment_status === "paid")
        .reduce((sum, ticket) => sum + ticket.passenger_count, 0);

      const scheduleData = schedule.toJSON();
      delete scheduleData.tickets;

      const responseData = {
        ...scheduleData,
        total_booked: totalBooked,
        available_seats: schedule.capacity - totalBooked,
      };

      return ApiResponse.success(res, responseData, "Jadwal berhasil diambil");
    } catch (error) {
      console.error("Get schedule by ID error:", error);
      return ApiResponse.serverError(res, "Gagal mengambil jadwal");
    }
  }

  // Create new schedule (admin only)
  static async createSchedule(req, res) {
    try {
      const {
        departure_time,
        departure_date,
        route_from = "Kendari",
        route_to = "Pulau Bokori",
        capacity = 50,
        price = 25000,
        description,
      } = req.body;

      // Log the incoming data for debugging
      console.log("Creating schedule with data:", {
        departure_date,
        departure_time,
        route_from,
        route_to,
        capacity,
        price,
      });

      // Cek apakah sudah ada jadwal di waktu dan rute yang sama
      const existingSchedule = await Schedule.findOne({
        where: {
          departure_date,
          departure_time,
          route_from,
          route_to,
          status: "active",
        },
      });

      if (existingSchedule) {
        console.log(
          "Conflict found with existing schedule:",
          existingSchedule.toJSON()
        );
        return ApiResponse.conflict(
          res,
          "Sudah ada jadwal aktif di waktu dan rute yang sama"
        );
      }

      const schedule = await Schedule.create({
        departure_time,
        departure_date,
        route_from,
        route_to,
        capacity,
        available_seats: capacity,
        price,
        description,
      });

      return ApiResponse.created(res, schedule, "Jadwal berhasil dibuat");
    } catch (error) {
      console.error("Create schedule error:", error);

      if (error.name === "SequelizeValidationError") {
        const errors = error.errors.map((err) => ({
          field: err.path,
          message: err.message,
        }));
        return ApiResponse.validationError(res, errors);
      }

      return ApiResponse.serverError(res, "Gagal membuat jadwal");
    }
  }

  // Update schedule (admin only)
  static async updateSchedule(req, res) {
    try {
      const { id } = req.params;
      const updateData = req.body;

      const schedule = await Schedule.findByPk(id);
      if (!schedule) {
        return ApiResponse.notFound(res, "Jadwal tidak ditemukan");
      }

      // Jika mengubah kapasitas, pastikan tidak kurang dari yang sudah dibooking
      if (updateData.capacity) {
        const totalBooked =
          (await Ticket.sum("passenger_count", {
            where: {
              schedule_id: id,
              payment_status: "paid",
            },
          })) || 0;

        if (updateData.capacity < totalBooked) {
          return ApiResponse.badRequest(
            res,
            `Kapasitas tidak boleh kurang dari ${totalBooked} (sudah dibooking)`
          );
        }

        updateData.available_seats = updateData.capacity - totalBooked;
      }

      await schedule.update(updateData);

      return ApiResponse.updated(res, schedule, "Jadwal berhasil diperbarui");
    } catch (error) {
      console.error("Update schedule error:", error);

      if (error.name === "SequelizeValidationError") {
        const errors = error.errors.map((err) => ({
          field: err.path,
          message: err.message,
        }));
        return ApiResponse.validationError(res, errors);
      }

      return ApiResponse.serverError(res, "Gagal memperbarui jadwal");
    }
  }

  // Delete schedule (admin only)
  static async deleteSchedule(req, res) {
    try {
      const { id } = req.params;

      const schedule = await Schedule.findByPk(id);
      if (!schedule) {
        return ApiResponse.notFound(res, "Jadwal tidak ditemukan");
      }

      // Cek apakah ada tiket yang sudah dibooking
      const ticketCount = await Ticket.count({
        where: {
          schedule_id: id,
          payment_status: "paid",
        },
      });

      if (ticketCount > 0) {
        return ApiResponse.badRequest(
          res,
          "Tidak dapat menghapus jadwal yang sudah memiliki booking"
        );
      }

      await schedule.destroy();

      return ApiResponse.deleted(res, "Jadwal berhasil dihapus");
    } catch (error) {
      console.error("Delete schedule error:", error);
      return ApiResponse.serverError(res, "Gagal menghapus jadwal");
    }
  }

  // Bulk delete schedules (admin only)
  static async bulkDeleteSchedules(req, res) {
    const { sequelize } = require("../db");
    const transaction = await sequelize.transaction();
    
    try {
      const { scheduleIds } = req.body;

      if (!scheduleIds || !Array.isArray(scheduleIds) || scheduleIds.length === 0) {
        await transaction.rollback();
        return ApiResponse.badRequest(res, "ID jadwal harus berupa array dan tidak boleh kosong");
      }

      // Cek apakah semua jadwal ada
      const schedules = await Schedule.findAll({
        where: {
          id: {
            [Op.in]: scheduleIds,
          },
        },
        transaction,
      });

      if (schedules.length !== scheduleIds.length) {
        await transaction.rollback();
        return ApiResponse.notFound(res, "Beberapa jadwal tidak ditemukan");
      }

      // Cek apakah ada jadwal yang sudah memiliki tiket dengan status paid
      const schedulesWithPaidTickets = await Ticket.findAll({
        where: {
          schedule_id: {
            [Op.in]: scheduleIds,
          },
          payment_status: 'paid',
        },
        attributes: ["schedule_id"],
        group: ["schedule_id"],
        transaction,
      });

      if (schedulesWithPaidTickets.length > 0) {
        const paidTicketScheduleIds = schedulesWithPaidTickets.map(ticket => ticket.schedule_id);
        await transaction.rollback();
        return ApiResponse.badRequest(
          res,
          `Tidak dapat menghapus jadwal dengan ID: ${paidTicketScheduleIds.join(", ")} karena sudah memiliki tiket berbayar`
        );
      }

      // Update foreign key references ke NULL terlebih dahulu untuk menghindari constraint error
      await Ticket.update(
        {
          validated_by: null,
          payment_verified_by: null,
        },
        {
          where: {
            schedule_id: {
              [Op.in]: scheduleIds,
            },
          },
          transaction,
        }
      );

      // Hapus semua tiket yang terkait dengan jadwal terlebih dahulu
      await Ticket.destroy({
        where: {
          schedule_id: {
            [Op.in]: scheduleIds,
          },
        },
        transaction,
      });

      // Hapus semua jadwal dengan force untuk mengatasi foreign key constraint
      const deletedCount = await Schedule.destroy({
        where: {
          id: {
            [Op.in]: scheduleIds,
          },
        },
        force: true,
        transaction,
      });

      await transaction.commit();
      
      return ApiResponse.success(
        res,
        { deletedCount, deletedIds: scheduleIds },
        `Berhasil menghapus ${deletedCount} jadwal`
      );
    } catch (error) {
      await transaction.rollback();
      console.error("Bulk delete schedules error:", error);
      return ApiResponse.serverError(res, "Gagal menghapus jadwal");
    }
  }

  // Get schedule statistics (admin only)
  static async getScheduleStats(req, res) {
    try {
      const today = dayjs().format("YYYY-MM-DD");

      // Get total schedules
      const totalSchedules = await Schedule.count();

      // Get active schedules
      const activeSchedules = await Schedule.count({
        where: {
          status: "active",
        },
      });

      // Get today's schedules
      const todaySchedules = await Schedule.count({
        where: {
          departure_date: today,
          status: "active",
        },
      });

      const responseData = {
        stats: {
          total: totalSchedules,
          active: activeSchedules,
          today: todaySchedules,
        },
      };

      return ApiResponse.success(
        res,
        responseData,
        "Statistik jadwal berhasil diambil"
      );
    } catch (error) {
      console.error("Get schedule stats error:", error);
      return ApiResponse.serverError(res, "Gagal mengambil statistik jadwal");
    }
  }

  // Staff schedule stats (staff only)
  static async getStaffScheduleStats(req, res) {
    try {
      const today = dayjs().format("YYYY-MM-DD");

      // Get active schedules
      const activeSchedules = await Schedule.count({
        where: {
          status: "active",
        },
      });

      // Get today's schedules
      const todaySchedules = await Schedule.count({
        where: {
          departure_date: today,
          status: "active",
        },
      });

      const responseData = {
        stats: {
          active: activeSchedules,
          today: todaySchedules,
        },
      };

      return ApiResponse.success(
        res,
        responseData,
        "Statistik jadwal berhasil diambil"
      );
    } catch (error) {
      console.error("Get staff schedule stats error:", error);
      return ApiResponse.serverError(res, "Gagal mengambil statistik jadwal");
    }
  }

  // User schedule management methods
  static async getUserSchedules(req, res) {
    try {
      const userId = req.user.id;
      const {
        page = 1,
        limit = 10,
        status,
        sortBy = "departure_date",
        sortOrder = "DESC",
      } = req.query;

      const offset = (page - 1) * limit;
      const whereClause = { created_by: userId };

      if (status) {
        whereClause.status = status;
      }

      const { count, rows: schedules } = await Schedule.findAndCountAll({
        where: whereClause,
        limit: parseInt(limit),
        offset: parseInt(offset),
        order: [[sortBy, sortOrder.toUpperCase()]],
        include: [
          {
            model: Ticket,
            as: "tickets",
            attributes: ["id", "passenger_count"],
            where: { payment_status: "paid" },
            required: false,
          },
        ],
      });

      const schedulesWithBookingInfo = schedules.map((schedule) => {
        const totalBooked = schedule.tickets.reduce(
          (sum, ticket) => sum + ticket.passenger_count,
          0
        );
        const availableSeats = schedule.total_seats - totalBooked;

        return {
          ...schedule.toJSON(),
          total_booked: totalBooked,
          available_seats: availableSeats,
        };
      });

      const responseData = {
        schedules: schedulesWithBookingInfo,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total: count,
          totalPages: Math.ceil(count / limit),
        },
      };

      return ApiResponse.success(
        res,
        responseData,
        "Jadwal pengguna berhasil diambil"
      );
    } catch (error) {
      console.error("Get user schedules error:", error);
      return ApiResponse.serverError(res, "Gagal mengambil jadwal pengguna");
    }
  }

  static async createUserSchedule(req, res) {
    try {
      const userId = req.user.id;
      const scheduleData = {
        ...req.body,
        created_by: userId,
        status: "active",
      };

      const schedule = await Schedule.create(scheduleData);
      return ApiResponse.created(res, schedule, "Jadwal berhasil dibuat");
    } catch (error) {
      console.error("Create user schedule error:", error);
      return ApiResponse.serverError(res, "Gagal membuat jadwal");
    }
  }

  static async updateUserSchedule(req, res) {
    try {
      const userId = req.user.id;
      const { id } = req.params;

      const schedule = await Schedule.findOne({
        where: { id, created_by: userId },
      });

      if (!schedule) {
        return ApiResponse.notFound(
          res,
          "Jadwal tidak ditemukan atau Anda tidak memiliki akses"
        );
      }

      // Check if schedule has bookings
      const hasBookings = await Ticket.findOne({
        where: {
          schedule_id: id,
          payment_status: "paid",
        },
      });

      if (hasBookings) {
        return ApiResponse.badRequest(
          res,
          "Tidak dapat mengubah jadwal yang sudah memiliki booking"
        );
      }

      await schedule.update(req.body);
      return ApiResponse.success(res, schedule, "Jadwal berhasil diperbarui");
    } catch (error) {
      console.error("Update user schedule error:", error);
      return ApiResponse.serverError(res, "Gagal memperbarui jadwal");
    }
  }

  static async deleteUserSchedule(req, res) {
    try {
      const userId = req.user.id;
      const { id } = req.params;

      const schedule = await Schedule.findOne({
        where: { id, created_by: userId },
      });

      if (!schedule) {
        return ApiResponse.notFound(
          res,
          "Jadwal tidak ditemukan atau Anda tidak memiliki akses"
        );
      }

      // Check if schedule has bookings
      const hasBookings = await Ticket.findOne({
        where: {
          schedule_id: id,
          payment_status: "paid",
        },
      });

      if (hasBookings) {
        return ApiResponse.badRequest(
          res,
          "Tidak dapat menghapus jadwal yang sudah memiliki booking"
        );
      }

      await schedule.destroy();
      return ApiResponse.success(res, null, "Jadwal berhasil dihapus");
    } catch (error) {
      console.error("Delete user schedule error:", error);
      return ApiResponse.serverError(res, "Gagal menghapus jadwal");
    }
  }
}

module.exports = ScheduleController;
