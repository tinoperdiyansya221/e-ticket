# Sistem Pembersihan Tiket Otomatis

## Deskripsi
Sistem ini secara otomatis menghapus tiket yang sudah kadaluarsa berdasarkan kriteria tertentu untuk menjaga kebersihan database dan mencegah penumpukan data yang tidak diperlukan.

## Kriteria Tiket yang Dihapus
Tiket akan dihapus secara otomatis jika memenuhi kondisi berikut:

1. **Tiket Dibatalkan**: Tiket dengan status `cancelled` yang sudah melewati 24 jam setelah tanggal keberangkatan
2. **Pembayaran Tertunda**: Tiket dengan `payment_status: "pending"` yang sudah melewati 24 jam setelah tanggal keberangkatan
3. **Tiket Terkonfirmasi Tidak Terpakai**: Tiket dengan status `confirmed` dan `payment_status: "paid"` yang sudah melewati 24 jam setelah tanggal keberangkatan
4. **Tiket Aktif Tidak Terpakai**: Tiket dengan status `active` dan `payment_status: "paid"` yang sudah melewati 24 jam setelah tanggal keberangkatan

## Jadwal Pembersihan
- **Otomatis**: Setiap hari pada pukul 02:00 WIB (Asia/Makassar)
- **Manual**: Dapat dipicu melalui endpoint API oleh admin

## Endpoint API

### Manual Cleanup (Admin Only)
```
DELETE /api/tickets/admin/cleanup-expired
Authorization: Bearer <admin_token>
```

**Response:**
```json
{
  "success": true,
  "message": "Berhasil menghapus X tiket kadaluarsa",
  "data": {
    "deletedCount": 5,
    "cutoffDate": "2024-01-15 02:00:00",
    "deletedTickets": [
      {
        "id": 123,
        "ticket_code": "TKT-ABC123",
        "status": "cancelled",
        "payment_status": "pending",
        "departure_date": "2024-01-14"
      }
    ]
  }
}
```

## Implementasi Teknis

### Cron Job
Menggunakan package `node-cron` dengan konfigurasi:
```javascript
cron.schedule('0 2 * * *', async () => {
  // Cleanup logic
}, {
  scheduled: true,
  timezone: "Asia/Makassar"
});
```

### Database Query
Menggunakan Sequelize dengan join ke tabel Schedule untuk mendapatkan tanggal keberangkatan:
```javascript
const expiredTickets = await Ticket.findAll({
  include: [{
    model: Schedule,
    as: "schedule",
    required: true,
  }],
  where: {
    [Op.or]: [
      // Kondisi-kondisi pembersihan
    ]
  }
});
```

## Logging
Semua aktivitas cleanup dicatat dalam console dengan format:
```
🧹 [CRON] Starting automatic ticket cleanup...
🧹 [CRON] Cleanup completed: 5 tickets deleted
```

## Keamanan
- Endpoint manual cleanup hanya dapat diakses oleh admin
- Menggunakan middleware `adminOnly` untuk otorisasi
- Validasi token JWT diperlukan

## Monitoring
- Log aktivitas cleanup tersimpan di console
- Response API memberikan detail tiket yang dihapus
- Error handling untuk kegagalan proses cleanup

## Konfigurasi
- Timezone dapat disesuaikan di `index.js`
- Jadwal cron dapat dimodifikasi sesuai kebutuhan
- Kriteria pembersihan dapat disesuaikan di `ticketController.js`