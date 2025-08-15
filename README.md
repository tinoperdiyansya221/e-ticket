# E-Ticket Bokori Backend API

Backend sistem e-ticket untuk penyebrangan laut ke Pulau Bokori (Sulawesi Tenggara) menggunakan Node.js + Express.

## 🚀 Teknologi yang Digunakan

- **Node.js + Express.js** - Web framework
- **SQLite** - Database untuk development
- **PostgreSQL** - Database untuk production
- **Sequelize** - ORM (Object Relational Mapping)
- **JWT** - Autentikasi dan otorisasi
- **bcryptjs** - Hashing password
- **QRCode** - Generate QR code untuk e-ticket
- **express-validator** - Validasi input
- **dayjs** - Manipulasi tanggal
- **cors** - Cross-Origin Resource Sharing

## 📁 Struktur Folder

```
backend/
├── controllers/          # Logic bisnis aplikasi
│   ├── authController.js
│   ├── scheduleController.js
│   └── ticketController.js
├── models/              # Model database Sequelize
│   ├── User.js
│   ├── Schedule.js
│   ├── Ticket.js
│   └── index.js
├── routes/              # Routing endpoint API
│   ├── auth.js
│   ├── schedule.js
│   ├── ticket.js
│   └── index.js
├── middleware/          # Middleware Express
│   ├── auth.js
│   └── validation.js
├── utils/               # Utility functions
│   ├── jwt.js
│   ├── response.js
│   └── seeder.js
├── db.js               # Konfigurasi database
├── index.js            # Entry point aplikasi
├── .env                # Environment variables
└── package.json        # Dependencies dan scripts
```

## 🛠 Instalasi dan Setup

### 1. Install Dependencies

```bash
npm install
```

### 2. Konfigurasi Environment

File `.env` sudah disediakan dengan konfigurasi default untuk development. Untuk production, sesuaikan dengan environment Anda.

### 3. Jalankan Database Seeder

```bash
# Seed semua data (users + schedules)
npm run seed

# Atau seed secara terpisah
npm run seed:users
npm run seed:schedules

# Clear semua data
npm run seed:clear
```

### 4. Jalankan Server Development

```bash
npm run dev
```

Server akan berjalan di `http://localhost:5000`

### 5. Jalankan Server Production

```bash
npm start
```

## 📋 Default Login Credentials

Setelah menjalankan seeder, Anda dapat login dengan akun berikut:

| Role    | Nomor HP     | Password   |
| ------- | ------------ | ---------- |
| Admin   | 081234567890 | admin123   |
| Petugas | 081234567891 | petugas123 |
| User    | 081234567892 | user123    |

## 🔗 API Endpoints

### Health Check

- `GET /` - Root endpoint
- `GET /api/health` - Health check

### Authentication

- `POST /api/auth/register` - Registrasi user baru
- `POST /api/auth/login` - Login user
- `GET /api/auth/profile` - Get profil user (protected)
- `PUT /api/auth/profile` - Update profil user (protected)
- `PUT /api/auth/change-password` - Ubah password (protected)

### Schedule Management

- `GET /api/schedule` - Get semua jadwal (public)
- `GET /api/schedule/:id` - Get jadwal by ID (public)
- `POST /api/schedule` - Buat jadwal baru (admin only)
- `PUT /api/schedule/:id` - Update jadwal (admin only)
- `DELETE /api/schedule/:id` - Hapus jadwal (admin only)
- `GET /api/schedule/admin/stats` - Statistik jadwal (admin only)

### Ticket Management

- `POST /api/tickets/book` - Booking tiket (protected)
- `GET /api/tickets/my-tickets` - Get tiket user (protected)
- `GET /api/tickets/:id` - Get tiket by ID (protected)
- `PUT /api/tickets/:id/cancel` - Cancel tiket (protected)
- `POST /api/tickets/validate` - Validasi tiket (staff only)
- `GET /api/tickets/admin/all` - Get semua tiket (admin only)
- `GET /api/tickets/admin/stats` - Statistik tiket (admin only)

## 🔐 Authentication & Authorization

### JWT Token

Semua endpoint yang memerlukan autentikasi menggunakan JWT token yang dikirim melalui header:

```
Authorization: Bearer <your-jwt-token>
```

### Role-based Access Control

- **User**: Dapat booking tiket, melihat tiket sendiri
- **Petugas**: Dapat validasi tiket + semua akses user
- **Admin**: Dapat mengelola jadwal, melihat semua data + semua akses petugas

## 📊 Database Schema

### Users Table

- `id` (Primary Key)
- `name` (String, required)
- `phone` (String, unique, required)
- `password` (String, hashed, required)
- `role` (Enum: user, admin, petugas)
- `isActive` (Boolean, default: true)
- `createdAt`, `updatedAt`

### Schedules Table

- `id` (Primary Key)
- `departure_time` (Time, required)
- `departure_date` (Date, required)
- `route_from` (String, default: 'Kendari')
- `route_to` (String, default: 'Pulau Bokori')
- `capacity` (Integer, default: 50)
- `available_seats` (Integer)
- `price` (Decimal, default: 25000)
- `status` (Enum: active, cancelled, completed)
- `description` (Text)
- `createdAt`, `updatedAt`

### Tickets Table

- `id` (Primary Key)
- `ticket_code` (String, unique, auto-generated)
- `passenger_name` (String, required)
- `passenger_phone` (String, required)
- `passenger_count` (Integer, required)
- `total_price` (Decimal, required)
- `booking_date` (DateTime, default: now)
- `payment_status` (Enum: pending, paid, cancelled, refunded)
- `ticket_status` (Enum: active, used, expired, cancelled)
- `qr_code` (Text, base64 QR code)
- `validated_at` (DateTime)
- `validated_by` (Foreign Key to Users)
- `user_id` (Foreign Key to Users)
- `schedule_id` (Foreign Key to Schedules)
- `createdAt`, `updatedAt`

## 🎯 Fitur Utama

### 1. Sistem Autentikasi

- Registrasi dengan nama, nomor HP, dan password
- Login menggunakan nomor HP dan password
- Password di-hash menggunakan bcryptjs
- JWT token untuk session management
- Role-based access control

### 2. Manajemen Jadwal

- CRUD jadwal keberangkatan
- Validasi kapasitas dan ketersediaan kursi
- Filter jadwal berdasarkan tanggal
- Statistik jadwal untuk admin

### 3. Sistem E-Ticket

- Booking tiket dengan validasi real-time
- Generate QR code otomatis
- Validasi tiket oleh petugas
- Cancel tiket dengan aturan waktu
- Tracking status tiket

### 4. Sistem Pembayaran (Simulasi)

- Pembayaran otomatis berhasil untuk development
- Status pembayaran tracking
- Refund simulation untuk cancel tiket

## 🔧 Development

### Environment Variables

Sesuaikan file `.env` untuk konfigurasi:

```env
NODE_ENV=development
PORT=5000
JWT_SECRET=your-secret-key
FRONTEND_URL=http://localhost:3000
```

### Database Migration

Untuk production dengan PostgreSQL:

1. Setup PostgreSQL database
2. Update environment variables di `.env`
3. Set `NODE_ENV=production`
4. Jalankan aplikasi (auto-sync disabled di production)

### Testing

```bash
# Health check
curl http://localhost:5000/api/health

# Register user
curl -X POST http://localhost:5000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"name":"Test User","phone":"081234567899","password":"test123"}'

# Login
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"phone":"081234567890","password":"admin123"}'
```

## 🚀 Deployment

### Production Setup

1. Set environment variables untuk production
2. Setup PostgreSQL database
3. Update `NODE_ENV=production`
4. Install dependencies: `npm install --production`
5. Start server: `npm start`

### Docker (Optional)

Buat `Dockerfile` untuk containerization:

```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install --production
COPY . .
EXPOSE 5000
CMD ["npm", "start"]
```

## 📝 API Response Format

Semua response menggunakan format standar:

```json
{
  "success": true,
  "message": "Pesan response",
  "data": {},
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

Untuk error:

```json
{
  "success": false,
  "message": "Pesan error",
  "errors": [],
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

## 🤝 Contributing

1. Fork repository
2. Buat feature branch
3. Commit changes
4. Push ke branch
5. Buat Pull Request

## 📄 License

MIT License - lihat file LICENSE untuk detail.

## 📞 Support

Untuk pertanyaan atau dukungan, silakan buat issue di repository ini.

---

**E-Ticket Bokori** - Sistem tiket elektronik untuk penyebrangan ke Pulau Bokori, Sulawesi Tenggara.
