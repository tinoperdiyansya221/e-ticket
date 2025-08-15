const { Ticket, Schedule, User } = require("../models");
const ApiResponse = require("../utils/response");
const { Op } = require("sequelize");
const dayjs = require("dayjs");

class TicketController {
  // Book new ticket
  static async bookTicket(req, res) {
    try {
      const {
        passenger_name,
        passenger_phone,
        passenger_count,
        schedule_id,
        payment_method,
      } = req.body;

      const userId = req.user.id;

      // Cek apakah jadwal ada dan aktif
      const schedule = await Schedule.findByPk(schedule_id);
      if (!schedule) {
        return ApiResponse.notFound(res, "Jadwal tidak ditemukan");
      }

      if (schedule.status !== "active") {
        return ApiResponse.badRequest(res, "Jadwal tidak aktif");
      }

      // Cek apakah jadwal sudah lewat
      const departureDateTime = dayjs(
        `${schedule.departure_date} ${schedule.departure_time}`
      );
      if (departureDateTime.isBefore(dayjs())) {
        return ApiResponse.badRequest(res, "Jadwal keberangkatan sudah lewat");
      }

      // Hitung total penumpang yang sudah booking
      const totalBooked =
        (await Ticket.sum("passenger_count", {
          where: {
            schedule_id,
            payment_status: "paid",
          },
        })) || 0;

      const availableSeats = schedule.capacity - totalBooked;

      // Cek ketersediaan kursi
      if (availableSeats < passenger_count) {
        return ApiResponse.badRequest(
          res,
          `Kursi tidak mencukupi. Tersedia: ${availableSeats} kursi`
        );
      }

      // Hitung total harga dengan sistem carter
      // Jika ≤5 orang: sistem carter (100.000)
      // Jika >5 orang: hitung per orang (20.000 per orang)
      const pricePerPerson = 20000;
      const charterPrice = 100000;
      const totalPrice = passenger_count <= 5 ? charterPrice : pricePerPerson * passenger_count;

      // Generate unique ticket code
      const timestamp = dayjs().format("YYYYMMDD");
      const randomNum = Math.floor(Math.random() * 10000)
        .toString()
        .padStart(4, "0");
      const ticketCode = `BKR${timestamp}${randomNum}`;

      // Buat tiket baru
      const ticket = await Ticket.create({
        ticket_code: ticketCode,
        passenger_name,
        passenger_phone,
        passenger_count,
        total_price: totalPrice,
        user_id: userId,
        schedule_id,
        payment_method: payment_method || null,
        payment_status:
          payment_method === "cash_on_location" ? "pending" : "pending",
      });

      // Include data schedule dalam response
      const ticketWithSchedule = await Ticket.findByPk(ticket.id, {
        include: [
          {
            model: Schedule,
            as: "schedule",
            attributes: [
              "departure_date",
              "departure_time",
              "route_from",
              "route_to",
              "price",
            ],
          },
        ],
      });

      return ApiResponse.created(
        res,
        ticketWithSchedule,
        "Tiket berhasil dibooking"
      );
    } catch (error) {
      console.error("Book ticket error:", error);

      if (error.name === "SequelizeValidationError") {
        const errors = error.errors.map((err) => ({
          field: err.path,
          message: err.message,
        }));
        return ApiResponse.validationError(res, errors);
      }

      return ApiResponse.serverError(res, "Gagal melakukan booking tiket");
    }
  }

  // Get user's tickets
  static async getUserTickets(req, res) {
    try {
      const userId = req.user.id;
      const {
        page = 1,
        limit = 10,
        status,
        sortBy = "booking_date",
        sortOrder = "DESC",
      } = req.query;

      const offset = (page - 1) * limit;
      const whereClause = { user_id: userId };

      if (status) {
        whereClause.ticket_status = status;
      }

      const { count, rows: tickets } = await Ticket.findAndCountAll({
        where: whereClause,
        limit: parseInt(limit),
        offset: parseInt(offset),
        order: [[sortBy, sortOrder.toUpperCase()]],
        include: [
          {
            model: Schedule,
            as: "schedule",
            attributes: [
              "departure_date",
              "departure_time",
              "route_from",
              "route_to",
            ],
          },
        ],
      });

      const pagination = {
        page: parseInt(page),
        limit: parseInt(limit),
        total: count,
      };

      return ApiResponse.paginated(
        res,
        tickets,
        pagination,
        "Tiket berhasil diambil"
      );
    } catch (error) {
      console.error("Get user tickets error:", error);
      return ApiResponse.serverError(res, "Gagal mengambil tiket");
    }
  }

  // Get ticket by ID
  static async getTicketById(req, res) {
    try {
      const { id } = req.params;
      const userId = req.user.id;
      const userRole = req.user.role;

      const whereClause = { id };

      // Jika bukan admin/petugas, hanya bisa lihat tiket sendiri
      if (!["admin", "petugas"].includes(userRole)) {
        whereClause.user_id = userId;
      }

      const ticket = await Ticket.findOne({
        where: whereClause,
        include: [
          {
            model: Schedule,
            as: "schedule",
          },
          {
            model: User,
            as: "user",
            attributes: ["id", "name", "phone"],
          },
          {
            model: User,
            as: "validator",
            attributes: ["id", "name"],
            required: false,
          },
        ],
      });

      if (!ticket) {
        return ApiResponse.notFound(res, "Tiket tidak ditemukan");
      }

      return ApiResponse.success(res, ticket, "Tiket berhasil diambil");
    } catch (error) {
      console.error("Get ticket by ID error:", error);
      return ApiResponse.serverError(res, "Gagal mengambil tiket");
    }
  }

  // Get ticket by code (for staff validation)
  static async getTicketByCode(req, res) {
    try {
      const { code } = req.params;
      const userRole = req.user.role;

      // Only staff and admin can access this endpoint
      if (userRole !== "petugas" && userRole !== "admin") {
        return ApiResponse.forbidden(res, "Akses ditolak");
      }

      const ticket = await Ticket.findOne({
        where: { ticket_code: code },
        include: [
          {
            model: Schedule,
            as: "schedule",
          },
          {
            model: User,
            as: "user",
            attributes: ["id", "name", "phone"],
          },
          {
            model: User,
            as: "validator",
            attributes: ["id", "name"],
            required: false,
          },
        ],
      });

      if (!ticket) {
        return ApiResponse.notFound(res, "Tiket tidak ditemukan");
      }

      return ApiResponse.success(res, "Detail tiket berhasil diambil", ticket);
    } catch (error) {
      console.error("Error getting ticket by code:", error);
      return ApiResponse.serverError(res, "Gagal mengambil detail tiket");
    }
  }

  // Validate ticket (petugas/admin only)
  static async validateTicket(req, res) {
    try {
      const { ticket_code } = req.body;
      const validatorId = req.user.id;

      // Cari tiket berdasarkan kode
      const ticket = await Ticket.findOne({
        where: { ticket_code },
        include: [
          {
            model: Schedule,
            as: "schedule",
          },
          {
            model: User,
            as: "user",
            attributes: ["name", "phone"],
          },
        ],
      });

      if (!ticket) {
        return ApiResponse.notFound(res, "Tiket tidak ditemukan");
      }

      // Cek apakah tiket untuk hari ini
      const today = dayjs().format("YYYY-MM-DD");
      if (ticket.schedule.departure_date !== today) {
        return ApiResponse.badRequest(
          res,
          "Tiket tidak berlaku untuk hari ini"
        );
      }

      // Validasi tiket
      try {
        await ticket.validateTicket(validatorId);

        // Reload ticket dengan data terbaru
        await ticket.reload({
          include: [
            {
              model: Schedule,
              as: "schedule",
            },
            {
              model: User,
              as: "user",
              attributes: ["name", "phone"],
            },
            {
              model: User,
              as: "validator",
              attributes: ["name"],
            },
          ],
        });

        return ApiResponse.success(res, ticket, "Tiket berhasil divalidasi");
      } catch (validationError) {
        return ApiResponse.badRequest(res, validationError.message);
      }
    } catch (error) {
      console.error("Validate ticket error:", error);
      return ApiResponse.serverError(res, "Gagal memvalidasi tiket");
    }
  }

  // Cancel ticket
  static async cancelTicket(req, res) {
    try {
      const { id } = req.params;
      const userId = req.user.id;
      const userRole = req.user.role;

      const whereClause = { id };

      // Jika bukan admin, hanya bisa cancel tiket sendiri
      if (userRole !== "admin") {
        whereClause.user_id = userId;
      }

      const ticket = await Ticket.findOne({
        where: whereClause,
        include: [
          {
            model: Schedule,
            as: "schedule",
          },
        ],
      });

      if (!ticket) {
        return ApiResponse.notFound(res, "Tiket tidak ditemukan");
      }

      if (ticket.ticket_status === "used") {
        return ApiResponse.badRequest(
          res,
          "Tiket sudah digunakan, tidak dapat dibatalkan"
        );
      }

      if (ticket.ticket_status === "cancelled") {
        return ApiResponse.badRequest(res, "Tiket sudah dibatalkan");
      }

      if (ticket.ticket_status === "expired") {
        return ApiResponse.badRequest(
          res,
          "Tiket sudah kadaluarsa, tidak dapat dibatalkan"
        );
      }

      // Cek apakah masih bisa dibatalkan (minimal 2 jam sebelum keberangkatan)
      const departureDateTime = dayjs(
        `${ticket.schedule.departure_date} ${ticket.schedule.departure_time}`
      );
      const now = dayjs();
      const hoursDiff = departureDateTime.diff(now, "hour");

      if (hoursDiff < 2) {
        return ApiResponse.badRequest(
          res,
          "Tiket tidak dapat dibatalkan kurang dari 2 jam sebelum keberangkatan"
        );
      }

      // Update status tiket
      await ticket.update({
        ticket_status: "cancelled",
        payment_status: "refunded", // Simulasi refund
      });

      return ApiResponse.success(res, ticket, "Tiket berhasil dibatalkan");
    } catch (error) {
      console.error("Cancel ticket error:", error);
      return ApiResponse.serverError(res, "Gagal membatalkan tiket");
    }
  }

  // Get all tickets (admin/petugas only)
  static async getAllTickets(req, res) {
    try {
      const {
        page = 1,
        limit = 10,
        status,
        payment_status,
        schedule_id,
        date,
        sortBy = "booking_date",
        sortOrder = "DESC",
      } = req.query;

      const offset = (page - 1) * limit;
      const whereClause = {};

      if (status) {
        whereClause.ticket_status = status;
      }

      if (payment_status) {
        whereClause.payment_status = payment_status;
      }

      if (schedule_id) {
        whereClause.schedule_id = schedule_id;
      }

      const includeClause = [
        {
          model: Schedule,
          as: "schedule",
          where: date ? { departure_date: date } : undefined,
        },
        {
          model: User,
          as: "user",
          attributes: ["id", "name", "phone"],
        },
        {
          model: User,
          as: "validator",
          attributes: ["id", "name"],
          required: false,
        },
      ];

      const { count, rows: tickets } = await Ticket.findAndCountAll({
        where: whereClause,
        limit: parseInt(limit),
        offset: parseInt(offset),
        order: [[sortBy, sortOrder.toUpperCase()]],
        include: includeClause,
      });

      const pagination = {
        page: parseInt(page),
        limit: parseInt(limit),
        total: count,
      };

      return ApiResponse.paginated(
        res,
        tickets,
        pagination,
        "Semua tiket berhasil diambil"
      );
    } catch (error) {
      console.error("Get all tickets error:", error);
      return ApiResponse.serverError(res, "Gagal mengambil semua tiket");
    }
  }

  // Get ticket statistics (admin only)
  static async getTicketStats(req, res) {
    try {
      const today = dayjs().format("YYYY-MM-DD");
      const thisMonth = dayjs().startOf('month').format("YYYY-MM-DD");
      const lastMonth = dayjs().subtract(1, 'month').startOf('month').format("YYYY-MM-DD");
      const lastMonthEnd = dayjs().subtract(1, 'month').endOf('month').format("YYYY-MM-DD");

      // Basic stats
      const totalTickets = await Ticket.count();
      const confirmedTickets = await Ticket.count({ where: { payment_status: 'paid' } });
      const pendingTickets = await Ticket.count({ where: { payment_status: 'pending' } });
      const totalRevenue = await Ticket.sum('total_price', { where: { payment_status: 'paid' } }) || 0;

      // Monthly stats
      const thisMonthTickets = await Ticket.count({
        where: {
          booking_date: { [Op.gte]: thisMonth }
        }
      });

      const thisMonthRevenue = await Ticket.sum('total_price', {
        where: {
          payment_status: 'paid',
          booking_date: { [Op.gte]: thisMonth }
        }
      }) || 0;

      const lastMonthRevenue = await Ticket.sum('total_price', {
        where: {
          payment_status: 'paid',
          booking_date: {
            [Op.gte]: lastMonth,
            [Op.lte]: lastMonthEnd
          }
        }
      }) || 0;

      // Status breakdown
      const statusBreakdown = await Ticket.findAll({
        attributes: [
          'payment_status',
          [require('sequelize').fn('COUNT', require('sequelize').col('id')), 'count']
        ],
        group: ['payment_status'],
        raw: true
      });

      const statusData = {};
      statusBreakdown.forEach(item => {
        statusData[item.payment_status] = parseInt(item.count);
      });

      // Route breakdown
      const routeBreakdown = await Ticket.findAll({
        attributes: [
          [require('sequelize').fn('COUNT', require('sequelize').col('Ticket.id')), 'bookings'],
          [require('sequelize').fn('SUM', require('sequelize').col('total_price')), 'revenue']
        ],
        include: [{
          model: Schedule,
          as: 'schedule',
          attributes: ['route_from', 'route_to']
        }],
        where: { payment_status: 'paid' },
        group: ['schedule.route_from', 'schedule.route_to'],
        order: [[require('sequelize').fn('COUNT', require('sequelize').col('Ticket.id')), 'DESC']],
        limit: 10,
        raw: true
      });

      const todayTickets = await Ticket.count({
        include: [
          {
            model: Schedule,
            as: "schedule",
            where: { departure_date: today },
          },
        ],
      });

      const todayRevenue =
        (await Ticket.sum("total_price", {
          where: {
            payment_status: "paid",
          },
          include: [
            {
              model: Schedule,
              as: "schedule",
              where: { departure_date: today },
            },
          ],
        })) || 0;

      // Calculate conversion rate (paid tickets / total tickets)
      const conversionRate = totalTickets > 0 ? (confirmedTickets / totalTickets) * 100 : 0;

      const responseData = {
        stats: {
          total: totalTickets,
          confirmed: confirmedTickets,
          pending: pendingTickets,
          revenue: totalRevenue,
          thisMonth: thisMonthTickets,
          monthlyRevenue: thisMonthRevenue,
          lastMonthRevenue: lastMonthRevenue,
          conversionRate: conversionRate
        },
        statusBreakdown: statusData,
        routeBreakdown: routeBreakdown,
        todayTickets,
        todayRevenue,
      };

      return ApiResponse.success(
        res,
        responseData,
        "Statistik tiket berhasil diambil"
      );
    } catch (error) {
      console.error("Get ticket stats error:", error);
      return ApiResponse.serverError(res, "Gagal mengambil statistik tiket");
    }
  }

  // Get analytics data for admin dashboard
  static async getAnalytics(req, res) {
    try {
      const { period = '7d' } = req.query;
      let startDate, endDate;
      
      // Set date range based on period
      switch (period) {
        case '7d':
          startDate = dayjs().subtract(7, 'days').format('YYYY-MM-DD');
          endDate = dayjs().format('YYYY-MM-DD');
          break;
        case '30d':
          startDate = dayjs().subtract(30, 'days').format('YYYY-MM-DD');
          endDate = dayjs().format('YYYY-MM-DD');
          break;
        case '90d':
          startDate = dayjs().subtract(90, 'days').format('YYYY-MM-DD');
          endDate = dayjs().format('YYYY-MM-DD');
          break;
        case '1y':
          startDate = dayjs().subtract(1, 'year').format('YYYY-MM-DD');
          endDate = dayjs().format('YYYY-MM-DD');
          break;
        default:
          startDate = dayjs().subtract(7, 'days').format('YYYY-MM-DD');
          endDate = dayjs().format('YYYY-MM-DD');
      }

      // Daily revenue and bookings trend
      const dailyTrend = await Ticket.findAll({
        attributes: [
          [require('sequelize').fn('DATE', require('sequelize').col('booking_date')), 'date'],
          [require('sequelize').fn('COUNT', require('sequelize').col('id')), 'bookings'],
          [require('sequelize').fn('SUM', require('sequelize').col('total_price')), 'revenue']
        ],
        where: {
          booking_date: {
            [Op.gte]: startDate,
            [Op.lte]: endDate
          },
          payment_status: 'paid'
        },
        group: [require('sequelize').fn('DATE', require('sequelize').col('booking_date'))],
        order: [[require('sequelize').fn('DATE', require('sequelize').col('booking_date')), 'ASC']],
        raw: true
      });

      // Peak hours analysis
      const peakHours = await Ticket.findAll({
        attributes: [
          [require('sequelize').fn('HOUR', require('sequelize').col('booking_date')), 'hour'],
          [require('sequelize').fn('COUNT', require('sequelize').col('id')), 'bookings']
        ],
        where: {
          booking_date: {
            [Op.gte]: startDate,
            [Op.lte]: endDate
          }
        },
        group: [require('sequelize').fn('HOUR', require('sequelize').col('booking_date'))],
        order: [[require('sequelize').fn('COUNT', require('sequelize').col('id')), 'DESC']],
        raw: true
      });

      // Popular routes with revenue
      const popularRoutes = await Ticket.findAll({
        attributes: [
          [require('sequelize').fn('COUNT', require('sequelize').col('Ticket.id')), 'bookings'],
          [require('sequelize').fn('SUM', require('sequelize').col('total_price')), 'revenue']
        ],
        include: [{
          model: Schedule,
          as: 'schedule',
          attributes: ['route_from', 'route_to', 'price']
        }],
        where: {
          booking_date: {
            [Op.gte]: startDate,
            [Op.lte]: endDate
          },
          payment_status: 'paid'
        },
        group: ['schedule.route_from', 'schedule.route_to'],
        order: [[require('sequelize').fn('COUNT', require('sequelize').col('Ticket.id')), 'DESC']],
        limit: 10,
        raw: true
      });

      // Payment method breakdown
      const paymentMethods = await Ticket.findAll({
        attributes: [
          'payment_method',
          [require('sequelize').fn('COUNT', require('sequelize').col('id')), 'count'],
          [require('sequelize').fn('SUM', require('sequelize').col('total_price')), 'revenue']
        ],
        where: {
          booking_date: {
            [Op.gte]: startDate,
            [Op.lte]: endDate
          },
          payment_status: 'paid'
        },
        group: ['payment_method'],
        raw: true
      });

      // User activity (new vs returning)
      const userActivity = await User.findAll({
        attributes: [
          [require('sequelize').fn('DATE', require('sequelize').col('created_at')), 'date'],
          [require('sequelize').fn('COUNT', require('sequelize').col('id')), 'new_users']
        ],
        where: {
          created_at: {
            [Op.gte]: startDate,
            [Op.lte]: endDate
          }
        },
        group: [require('sequelize').fn('DATE', require('sequelize').col('created_at'))],
        order: [[require('sequelize').fn('DATE', require('sequelize').col('created_at')), 'ASC']],
        raw: true
      });

      const responseData = {
        period,
        dateRange: { startDate, endDate },
        dailyTrend,
        peakHours,
        popularRoutes,
        paymentMethods,
        userActivity
      };

      return ApiResponse.success(
        res,
        responseData,
        "Data analytics berhasil diambil"
      );
    } catch (error) {
      console.error("Get analytics error:", error);
      return ApiResponse.serverError(res, "Gagal mengambil data analytics");
    }
  }

  // Get staff statistics (for petugas dashboard)
  static async getStaffStats(req, res) {
    try {
      const today = dayjs().format("YYYY-MM-DD");
      const staffId = req.user.id;

      // Total tiket yang divalidasi hari ini oleh petugas
      const todayValidated = await Ticket.count({
        where: {
          validated_by: staffId,
          validated_at: {
            [Op.gte]: dayjs().startOf('day').toDate(),
            [Op.lte]: dayjs().endOf('day').toDate(),
          },
        },
      });

      // Total tiket hari ini yang perlu divalidasi
      const todayTickets = await Ticket.count({
        where: {
          payment_status: "paid",
        },
        include: [
          {
            model: Schedule,
            as: "schedule",
            where: { departure_date: today },
          },
        ],
      });

      // Tiket yang sudah divalidasi hari ini (semua petugas)
      const totalValidatedToday = await Ticket.count({
        where: {
          ticket_status: "used",
          validated_at: {
            [Op.gte]: dayjs().startOf('day').toDate(),
            [Op.lte]: dayjs().endOf('day').toDate(),
          },
        },
      });

      // Tiket yang menunggu validasi (status active dan payment_status paid)
      const pendingValidation = await Ticket.count({
        where: {
          ticket_status: "active",
          payment_status: "paid",
        },
        include: [
          {
            model: Schedule,
            as: "schedule",
            where: { departure_date: today },
          },
        ],
      });

      // Total validasi oleh petugas ini (sepanjang masa)
      const totalValidatedByStaff = await Ticket.count({
        where: {
          validated_by: staffId,
        },
      });

      const responseData = {
        todayValidated,
        todayTickets,
        totalValidatedToday,
        pendingValidation,
        totalValidatedByStaff,
      };

      return ApiResponse.success(
        res,
        responseData,
        "Statistik petugas berhasil diambil"
      );
    } catch (error) {
      console.error("Get staff stats error:", error);
      return ApiResponse.serverError(res, "Gagal mengambil statistik petugas");
    }
  }

  // Get today's tickets for staff validation
  static async getTodayTickets(req, res) {
    try {
      const today = dayjs().format("YYYY-MM-DD");
      const { page = 1, limit = 20, status = 'all' } = req.query;
      const offset = (page - 1) * limit;

      let whereCondition = {
        payment_status: "paid",
      };

      if (status !== 'all') {
        whereCondition.ticket_status = status;
      }

      const tickets = await Ticket.findAndCountAll({
        where: whereCondition,
        include: [
          {
            model: Schedule,
            as: "schedule",
            where: { departure_date: today },
            attributes: [
              "departure_date",
              "departure_time",
              "route_from",
              "route_to",
              "price",
            ],
          },
          {
            model: User,
            as: "user",
            attributes: ["name", "phone"],
          },
          {
            model: User,
            as: "validator",
            attributes: ["name"],
          },
        ],
        order: [["created_at", "DESC"]],
        limit: parseInt(limit),
        offset: parseInt(offset),
      });

      const responseData = {
        tickets: tickets.rows,
        pagination: {
          currentPage: parseInt(page),
          totalPages: Math.ceil(tickets.count / limit),
          totalItems: tickets.count,
          itemsPerPage: parseInt(limit),
        },
      };

      return ApiResponse.success(
        res,
        responseData,
        "Tiket hari ini berhasil diambil"
      );
    } catch (error) {
      console.error("Get today tickets error:", error);
      return ApiResponse.serverError(res, "Gagal mengambil tiket hari ini");
    }
  }

  // Cancel ticket by user
  static async cancelTicket(req, res) {
    try {
      const { id } = req.params;
      const { cancellation_reason } = req.body;
      const userId = req.user.id;

      const ticket = await Ticket.findOne({
        where: { id, user_id: userId },
        include: [
          {
            model: Schedule,
            as: "schedule",
          },
        ],
      });

      if (!ticket) {
        return ApiResponse.notFound(res, "Tiket tidak ditemukan");
      }

      if (ticket.payment_status === "cancelled") {
        return ApiResponse.badRequest(res, "Tiket sudah dibatalkan");
      }

      if (ticket.ticket_status === "used") {
        return ApiResponse.badRequest(
          res,
          "Tiket yang sudah digunakan tidak dapat dibatalkan"
        );
      }

      // Check if departure is within 24 hours
      const departureDateTime = dayjs(
        `${ticket.schedule.departure_date} ${ticket.schedule.departure_time}`
      );
      const now = dayjs();
      const hoursDiff = departureDateTime.diff(now, "hour");

      if (hoursDiff < 24) {
        return ApiResponse.badRequest(
          res,
          "Tiket tidak dapat dibatalkan kurang dari 24 jam sebelum keberangkatan"
        );
      }

      await ticket.update({
        payment_status: "cancelled",
        ticket_status: "cancelled",
        cancelled_at: new Date(),
        cancellation_reason: cancellation_reason || "Dibatalkan oleh pengguna",
      });

      return ApiResponse.success(res, ticket, "Tiket berhasil dibatalkan");
    } catch (error) {
      console.error("Cancel ticket error:", error);
      return ApiResponse.serverError(res, "Gagal membatalkan tiket");
    }
  }

  // Update payment status
  static async updatePaymentStatus(req, res) {
    try {
      const { id } = req.params;
      const { payment_status, payment_proof } = req.body;
      const userId = req.user.id;

      const ticket = await Ticket.findOne({
        where: { id, user_id: userId },
      });

      if (!ticket) {
        return ApiResponse.notFound(res, "Tiket tidak ditemukan");
      }

      if (ticket.payment_status === "cancelled") {
        return ApiResponse.badRequest(res, "Tiket sudah dibatalkan");
      }

      const updateData = { payment_status };
      if (payment_proof) {
        updateData.payment_proof = payment_proof;
      }

      await ticket.update(updateData);

      const updatedTicket = await Ticket.findByPk(ticket.id, {
        include: [
          {
            model: Schedule,
            as: "schedule",
          },
        ],
      });

      return ApiResponse.success(
        res,
        updatedTicket,
        "Status pembayaran berhasil diperbarui"
      );
    } catch (error) {
      console.error("Update payment status error:", error);
      return ApiResponse.serverError(
        res,
        "Gagal memperbarui status pembayaran"
      );
    }
  }

  // Admin update payment status
  static async adminUpdatePaymentStatus(req, res) {
    try {
      console.log("Admin update payment status - Request params:", req.params);
      console.log("Admin update payment status - Request body:", req.body);
      console.log("Admin update payment status - User:", req.user);

      const { id } = req.params;
      const { payment_status } = req.body;

      const ticket = await Ticket.findByPk(id, {
        include: [
          {
            model: Schedule,
            as: "schedule",
          },
          {
            model: User,
            as: "user",
            attributes: ["id", "name", "phone"],
          },
        ],
      });

      if (!ticket) {
        return ApiResponse.notFound(res, "Tiket tidak ditemukan");
      }

      if (ticket.payment_status === "cancelled") {
        return ApiResponse.badRequest(res, "Tiket sudah dibatalkan");
      }

      // Update payment status
      await ticket.update({ payment_status });

      // If payment is confirmed, update ticket status to confirmed
      if (payment_status === "paid" && ticket.ticket_status === "pending") {
        await ticket.update({ ticket_status: "confirmed" });
      }

      const updatedTicket = await Ticket.findByPk(ticket.id, {
        include: [
          {
            model: Schedule,
            as: "schedule",
          },
          {
            model: User,
            as: "user",
            attributes: ["id", "name", "phone"],
          },
        ],
      });

      return ApiResponse.success(
        res,
        updatedTicket,
        "Status pembayaran berhasil diperbarui oleh admin"
      );
    } catch (error) {
      console.error("Admin update payment status error:", error);
      console.error("Error stack:", error.stack);
      console.error("Error message:", error.message);
      return ApiResponse.serverError(
        res,
        "Gagal memperbarui status pembayaran"
      );
    }
  }

  // Delete cancelled ticket
  static async deleteTicket(req, res) {
    try {
      const { id } = req.params;
      const userId = req.user.id;

      const ticket = await Ticket.findOne({
        where: { id, user_id: userId },
        include: [
          {
            model: Schedule,
            as: "schedule",
          },
        ],
      });

      if (!ticket) {
        return ApiResponse.notFound(res, "Tiket tidak ditemukan");
      }

      // Only allow deletion of cancelled tickets
      if (ticket.payment_status !== "cancelled") {
        return ApiResponse.badRequest(
          res,
          "Hanya tiket yang dibatalkan yang dapat dihapus"
        );
      }

      // Check if ticket is older than 24 hours after cancellation
      const cancelledAt = dayjs(ticket.cancelled_at);
      const now = dayjs();
      const hoursSinceCancellation = now.diff(cancelledAt, "hour");

      if (hoursSinceCancellation < 24) {
        return ApiResponse.badRequest(
          res,
          "Tiket hanya dapat dihapus 24 jam setelah dibatalkan"
        );
      }

      await ticket.destroy();

      return ApiResponse.success(res, null, "Tiket berhasil dihapus");
    } catch (error) {
      console.error("Delete ticket error:", error);
      return ApiResponse.serverError(res, "Gagal menghapus tiket");
    }
  }

  // Admin delete ticket (for expired and cancelled tickets)
  static async adminDeleteTicket(req, res) {
    try {
      const { id } = req.params;

      const ticket = await Ticket.findOne({
        where: { id },
        include: [
          {
            model: Schedule,
            as: "schedule",
          },
        ],
      });

      if (!ticket) {
        return ApiResponse.notFound(res, "Tiket tidak ditemukan");
      }

      // Admin can delete expired tickets or cancelled tickets
      if (ticket.ticket_status !== "expired" && ticket.payment_status !== "cancelled") {
        return ApiResponse.badRequest(
          res,
          "Hanya tiket yang kedaluwarsa atau dibatalkan yang dapat dihapus"
        );
      }

      // For cancelled tickets, check if older than 24 hours
      if (ticket.payment_status === "cancelled") {
        const cancelledAt = dayjs(ticket.cancelled_at);
        const now = dayjs();
        const hoursSinceCancellation = now.diff(cancelledAt, "hour");

        if (hoursSinceCancellation < 24) {
          return ApiResponse.badRequest(
            res,
            "Tiket yang dibatalkan hanya dapat dihapus 24 jam setelah dibatalkan"
          );
        }
      }

      await ticket.destroy();

      return ApiResponse.success(res, null, "Tiket berhasil dihapus");
    } catch (error) {
      console.error("Admin delete ticket error:", error);
      return ApiResponse.serverError(res, "Gagal menghapus tiket");
    }
  }

  // Bulk delete old cancelled tickets (for admin/cleanup)
  static async bulkDeleteCancelledTickets(req, res) {
    try {
      const { days = 30 } = req.query; // Default 30 days
      const cutoffDate = dayjs().subtract(days, "day").toDate();

      const deletedCount = await Ticket.destroy({
        where: {
          payment_status: "cancelled",
          cancelled_at: {
            [Op.lt]: cutoffDate,
          },
        },
      });

      return ApiResponse.success(
        res,
        { deletedCount },
        `Berhasil menghapus ${deletedCount} tiket yang dibatalkan`
      );
    } catch (error) {
      console.error("Bulk delete cancelled tickets error:", error);
      return ApiResponse.serverError(
        res,
        "Gagal menghapus tiket yang dibatalkan"
      );
    }
  }

  // Process cash payment (for staff)
  static async processCashPayment(req, res) {
    try {
      const { ticket_code } = req.body;
      const userRole = req.user.role;
      const staffId = req.user.id;

      // Only staff and admin can process cash payments
      if (userRole !== "petugas" && userRole !== "admin") {
        return ApiResponse.forbidden(res, "Akses ditolak");
      }

      const ticket = await Ticket.findOne({
        where: { ticket_code },
        include: [
          {
            model: Schedule,
            as: "schedule",
          },
          {
            model: User,
            as: "user",
            attributes: ["id", "name", "phone"],
          },
        ],
      });

      if (!ticket) {
        return ApiResponse.notFound(res, "Tiket tidak ditemukan");
      }

      if (ticket.payment_method !== "cash_on_location") {
        return ApiResponse.badRequest(
          res,
          "Tiket ini bukan pembayaran tunai di lokasi"
        );
      }

      if (ticket.payment_status === "paid") {
        return ApiResponse.badRequest(res, "Pembayaran sudah diproses");
      }

      if (ticket.payment_status === "cancelled") {
        return ApiResponse.badRequest(res, "Tiket sudah dibatalkan");
      }

      // Update payment status to paid
      await ticket.update({
        payment_status: "paid",
        ticket_status: "active",
        paid_at: new Date(),
        processed_by: staffId,
      });

      const updatedTicket = await Ticket.findOne({
        where: { ticket_code },
        include: [
          {
            model: Schedule,
            as: "schedule",
          },
          {
            model: User,
            as: "user",
            attributes: ["id", "name", "phone"],
          },
        ],
      });

      return ApiResponse.success(
        res,
        "Pembayaran tunai berhasil diproses",
        updatedTicket
      );
    } catch (error) {
      console.error("Process cash payment error:", error);
      return ApiResponse.error(res, "Gagal memproses pembayaran tunai");
    }
  }

  // Cleanup expired tickets automatically
  static async cleanupExpiredTickets(req, res) {
    try {
      const now = dayjs();
      const cutoffTime = now.subtract(24, 'hour');

      // Find tickets that should be deleted:
      // 1. Cancelled tickets older than 24 hours after departure date
      // 2. Pending payment tickets older than 24 hours after departure date
      // 3. Confirmed but unused tickets older than 24 hours after departure date
      const expiredTickets = await Ticket.findAll({
        include: [
          {
            model: Schedule,
            as: "schedule",
            required: true,
          },
        ],
        where: {
          [Op.or]: [
            // Cancelled tickets
            {
              ticket_status: "cancelled",
              '$schedule.departure_date$': {
                [Op.lt]: cutoffTime.format('YYYY-MM-DD'),
              },
            },
            // Pending payment tickets past departure + 24h
            {
              payment_status: "pending",
              '$schedule.departure_date$': {
                [Op.lt]: cutoffTime.format('YYYY-MM-DD'),
              },
            },
            // Confirmed but unused tickets past departure + 24h
            {
              ticket_status: "confirmed",
              payment_status: "paid",
              '$schedule.departure_date$': {
                [Op.lt]: cutoffTime.format('YYYY-MM-DD'),
              },
            },
            // Active but unused tickets past departure + 24h
            {
              ticket_status: "active",
              payment_status: "paid",
              '$schedule.departure_date$': {
                [Op.lt]: cutoffTime.format('YYYY-MM-DD'),
              },
            },
          ],
        },
      });

      if (expiredTickets.length === 0) {
        return ApiResponse.success(
          res,
          "Tidak ada tiket kadaluarsa yang perlu dihapus",
          {
            deletedCount: 0,
            cutoffDate: cutoffTime.format('YYYY-MM-DD HH:mm:ss'),
          }
        );
      }

      // Delete expired tickets
      const ticketIds = expiredTickets.map(ticket => ticket.id);
      const deletedCount = await Ticket.destroy({
        where: {
          id: {
            [Op.in]: ticketIds,
          },
        },
      });

      console.log(`Cleanup: Deleted ${deletedCount} expired tickets`);

      return ApiResponse.success(
        res,
        `Berhasil menghapus ${deletedCount} tiket kadaluarsa`,
        {
          deletedCount,
          cutoffDate: cutoffTime.format('YYYY-MM-DD HH:mm:ss'),
          deletedTickets: expiredTickets.map(ticket => ({
            id: ticket.id,
            ticket_code: ticket.ticket_code,
            status: ticket.ticket_status,
            payment_status: ticket.payment_status,
            departure_date: ticket.schedule?.departure_date,
          })),
        }
      );
    } catch (error) {
      console.error("Error cleaning up expired tickets:", error);
      return ApiResponse.error(res, "Gagal membersihkan tiket kadaluarsa");
    }
  }

  // Mark tickets as expired (for tickets past 24 hours from departure and not used)
  static async markExpiredTickets(req, res) {
    try {
      const now = dayjs();
      const cutoffTime = now.subtract(24, 'hour');

      // Find tickets that should be marked as expired:
      // Active or confirmed tickets that are past departure + 24h and not used
      const ticketsToExpire = await Ticket.findAll({
        include: [
          {
            model: Schedule,
            as: "schedule",
            required: true,
          },
        ],
        where: {
          [Op.and]: [
            {
              ticket_status: {
                [Op.in]: ["active", "confirmed"]
              }
            },
            {
              payment_status: "paid"
            },
            {
              validated_at: null // Not used yet
            },
            {
              '$schedule.departure_date$': {
                [Op.lt]: cutoffTime.format('YYYY-MM-DD'),
              },
            },
          ],
        },
      });

      if (ticketsToExpire.length === 0) {
        return ApiResponse.success(
          res,
          "Tidak ada tiket yang perlu diubah menjadi expired",
          {
            expiredCount: 0,
            cutoffDate: cutoffTime.format('YYYY-MM-DD HH:mm:ss'),
          }
        );
      }

      // Update tickets to expired status
      const ticketIds = ticketsToExpire.map(ticket => ticket.id);
      const [expiredCount] = await Ticket.update(
        { ticket_status: "expired" },
        {
          where: {
            id: {
              [Op.in]: ticketIds,
            },
          },
        }
      );

      console.log(`Marked ${expiredCount} tickets as expired`);

      return ApiResponse.success(
        res,
        `Berhasil mengubah ${expiredCount} tiket menjadi expired`,
        {
          expiredCount,
          cutoffDate: cutoffTime.format('YYYY-MM-DD HH:mm:ss'),
          expiredTickets: ticketsToExpire.map(ticket => ({
            id: ticket.id,
            ticket_code: ticket.ticket_code,
            passenger_name: ticket.passenger_name,
            departure_date: ticket.schedule?.departure_date,
          })),
        }
      );
    } catch (error) {
      console.error("Error marking expired tickets:", error);
      return ApiResponse.serverError(res, "Gagal mengubah status tiket menjadi expired");
    }
  }

  // Run automatic cleanup (for cron job)
  static async runAutomaticCleanup() {
    try {
      const now = dayjs();
      const cutoffTime = now.subtract(24, 'hour');

      // First, mark tickets as expired
      const ticketsToExpire = await Ticket.findAll({
        include: [
          {
            model: Schedule,
            as: "schedule",
            required: true,
          },
        ],
        where: {
          [Op.and]: [
            {
              ticket_status: {
                [Op.in]: ["active", "confirmed"]
              }
            },
            {
              payment_status: "paid"
            },
            {
              validated_at: null // Not used yet
            },
            {
              '$schedule.departure_date$': {
                [Op.lt]: cutoffTime.format('YYYY-MM-DD'),
              },
            },
          ],
        },
      });

      let expiredCount = 0;
      if (ticketsToExpire.length > 0) {
        const ticketIds = ticketsToExpire.map(ticket => ticket.id);
        const [updateCount] = await Ticket.update(
          { ticket_status: "expired" },
          {
            where: {
              id: {
                [Op.in]: ticketIds,
              },
            },
          }
        );
        expiredCount = updateCount;
        console.log(`[CLEANUP] Automatically marked ${expiredCount} tickets as expired at ${now.format('YYYY-MM-DD HH:mm:ss')}`);
      }

      // Then, delete old cancelled and pending tickets
      const ticketsToDelete = await Ticket.findAll({
        include: [
          {
            model: Schedule,
            as: "schedule",
            required: true,
          },
        ],
        where: {
          [Op.or]: [
            // Cancelled tickets older than 7 days
            {
              ticket_status: "cancelled",
              cancelled_at: {
                [Op.lt]: now.subtract(7, 'day').toDate(),
              },
            },
            // Pending payment tickets past departure + 24h
            {
              payment_status: "pending",
              '$schedule.departure_date$': {
                [Op.lt]: cutoffTime.format('YYYY-MM-DD'),
              },
            },
          ],
        },
      });

      let deletedCount = 0;
      if (ticketsToDelete.length > 0) {
        const ticketIds = ticketsToDelete.map(ticket => ticket.id);
        deletedCount = await Ticket.destroy({
          where: {
            id: {
              [Op.in]: ticketIds,
            },
          },
        });
        console.log(`[CLEANUP] Automatically deleted ${deletedCount} old tickets at ${now.format('YYYY-MM-DD HH:mm:ss')}`);
      }

      if (expiredCount === 0 && deletedCount === 0) {
        console.log(`[CLEANUP] No tickets to process at ${now.format('YYYY-MM-DD HH:mm:ss')}`);
      }

      return { 
        success: true, 
        expiredCount, 
        deletedCount, 
        cutoffDate: cutoffTime.format('YYYY-MM-DD HH:mm:ss') 
      };
    } catch (error) {
      console.error("[CLEANUP] Error in automatic cleanup:", error);
      return { success: false, error: error.message };
    }
  }

  // Download ticket
  static async downloadTicket(req, res) {
    try {
      const { id } = req.params;
      const userId = req.user.id;
      const userRole = req.user.role;

      const whereClause = { id };

      // Jika bukan admin, hanya bisa download tiket sendiri
      if (userRole !== "admin") {
        whereClause.user_id = userId;
      }

      const ticket = await Ticket.findOne({
        where: whereClause,
        include: [
          {
            model: Schedule,
            as: "schedule",
          },
          {
            model: User,
            as: "user",
            attributes: ["name", "email"],
          },
        ],
      });

      if (!ticket) {
        return ApiResponse.notFound(res, "Tiket tidak ditemukan");
      }

      // Cek status tiket - tidak bisa download jika expired
      if (ticket.ticket_status === "expired") {
        return ApiResponse.badRequest(
          res,
          "Tiket sudah kadaluarsa, tidak dapat diunduh"
        );
      }

      // Cek status tiket - tidak bisa download jika cancelled
      if (ticket.ticket_status === "cancelled") {
        return ApiResponse.badRequest(
          res,
          "Tiket sudah dibatalkan, tidak dapat diunduh"
        );
      }

      // Cek status pembayaran - hanya bisa download jika sudah paid
      if (ticket.payment_status !== "paid") {
        return ApiResponse.badRequest(
          res,
          "Tiket belum dibayar, tidak dapat diunduh"
        );
      }

      // TODO: Implement actual PDF generation
      // For now, return ticket data as JSON
      const ticketData = {
        ticket_code: ticket.ticket_code,
        passenger_name: ticket.passenger_name,
        passenger_phone: ticket.passenger_phone,
        passenger_count: ticket.passenger_count,
        total_price: ticket.total_price,
        booking_date: ticket.booking_date,
        schedule: {
          departure_date: ticket.schedule.departure_date,
          departure_time: ticket.schedule.departure_time,
          arrival_time: ticket.schedule.arrival_time,
          origin: ticket.schedule.route_from,
          destination: ticket.schedule.route_to,
          price: ticket.schedule.price,
        },
        qr_code: ticket.qr_code,
        ticket_status: ticket.ticket_status,
        payment_status: ticket.payment_status,
      };

      return ApiResponse.success(res, ticketData, "Data tiket berhasil diambil");
    } catch (error) {
      console.error("Download ticket error:", error);
      return ApiResponse.serverError(res, "Gagal mengunduh tiket");
    }
  }

  // Upload payment proof
  static async uploadPaymentProof(req, res) {
    try {
      const { id } = req.params;
      const userId = req.user.id;

      // Check if file was uploaded
      if (!req.file) {
        return ApiResponse.badRequest(res, "File bukti pembayaran harus diupload");
      }

      // Find ticket
      const ticket = await Ticket.findByPk(id);
      if (!ticket) {
        return ApiResponse.notFound(res, "Tiket tidak ditemukan");
      }

      // Check ownership
      if (ticket.user_id !== userId) {
        return ApiResponse.forbidden(
          res,
          "Anda tidak memiliki akses ke tiket ini"
        );
      }

      // Check if ticket is still pending
      if (ticket.payment_status !== "pending") {
        return ApiResponse.badRequest(
          res,
          "Bukti pembayaran hanya dapat diupload untuk tiket dengan status pending"
        );
      }

      // Generate file URL
      const fileUrl = `/public/uploads/${req.file.filename}`;

      // Update ticket with payment proof
      await ticket.update({
        payment_proof: fileUrl,
      });

      return ApiResponse.success(
        res,
        {
          ticket_id: ticket.id,
          payment_proof: fileUrl,
        },
        "Bukti pembayaran berhasil diupload"
      );
    } catch (error) {
      console.error("Upload payment proof error:", error);
      return ApiResponse.serverError(res, "Gagal mengupload bukti pembayaran");
    }
  }
}

module.exports = TicketController;
