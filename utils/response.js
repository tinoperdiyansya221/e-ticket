// Standardized API response helper
class ApiResponse {
  static success(res, data = null, message = "Berhasil", statusCode = 200) {
    return res.status(statusCode).json({
      success: true,
      message,
      data,
      timestamp: new Date().toISOString(),
    });
  }

  static error(
    res,
    message = "Terjadi kesalahan",
    statusCode = 500,
    errors = null
  ) {
    return res.status(statusCode).json({
      success: false,
      message,
      errors,
      timestamp: new Date().toISOString(),
    });
  }

  static created(res, data = null, message = "Data berhasil dibuat") {
    return this.success(res, data, message, 201);
  }

  static updated(res, data = null, message = "Data berhasil diperbarui") {
    return this.success(res, data, message, 200);
  }

  static deleted(res, message = "Data berhasil dihapus") {
    return this.success(res, null, message, 200);
  }

  static notFound(res, message = "Data tidak ditemukan") {
    return this.error(res, message, 404);
  }

  static badRequest(res, message = "Permintaan tidak valid", errors = null) {
    return this.error(res, message, 400, errors);
  }

  static unauthorized(res, message = "Tidak memiliki akses") {
    return this.error(res, message, 401);
  }

  static forbidden(res, message = "Akses ditolak") {
    return this.error(res, message, 403);
  }

  static conflict(res, message = "Data sudah ada") {
    return this.error(res, message, 409);
  }

  static validationError(res, errors, message = "Data tidak valid") {
    return this.error(res, message, 422, errors);
  }

  static serverError(res, message = "Terjadi kesalahan server") {
    return this.error(res, message, 500);
  }

  // Pagination response
  static paginated(res, data, pagination, message = "Data berhasil diambil") {
    return res.status(200).json({
      success: true,
      message,
      data,
      pagination: {
        currentPage: pagination.page,
        totalPages: Math.ceil(pagination.total / pagination.limit),
        totalItems: pagination.total,
        itemsPerPage: pagination.limit,
        hasNextPage:
          pagination.page < Math.ceil(pagination.total / pagination.limit),
        hasPrevPage: pagination.page > 1,
      },
      timestamp: new Date().toISOString(),
    });
  }
}

module.exports = ApiResponse;
