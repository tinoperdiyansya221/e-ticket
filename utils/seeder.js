const { User, Schedule } = require("../models");
const dayjs = require("dayjs");

class Seeder {
  static async seedUsers() {
    try {
      console.log("🌱 Seeding users...");

      const users = [
        {
          name: "Admin Bokori",
          phone: "081234567890",
          password: "admin123",
          role: "admin",
        },
        {
          name: "Petugas Pelabuhan",
          phone: "081234567891",
          password: "petugas123",
          role: "petugas",
        },
        {
          name: "John Doe",
          phone: "081234567892",
          password: "user123",
          role: "user",
        },
        {
          name: "Jane Smith",
          phone: "081234567893",
          password: "user123",
          role: "user",
        },
        {
          name: "Ahmad Wijaya",
          phone: "081234567894",
          password: "user123",
          role: "user",
        },
      ];

      for (const userData of users) {
        const existingUser = await User.findOne({
          where: { phone: userData.phone },
        });
        if (!existingUser) {
          await User.create(userData);
          console.log(`✅ User created: ${userData.name} (${userData.role})`);
        } else {
          console.log(`⚠️  User already exists: ${userData.name}`);
        }
      }

      console.log("✅ Users seeding completed");
    } catch (error) {
      console.error("❌ Error seeding users:", error);
    }
  }

  static async seedSchedules() {
    try {
      console.log("🌱 Seeding schedules...");

      const today = dayjs();
      const schedules = [];

      // Generate schedules untuk 7 hari ke depan
      for (let i = 0; i < 7; i++) {
        const date = today.add(i, "day").format("YYYY-MM-DD");

        // 3 jadwal per hari
        const dailySchedules = [
          {
            departure_time: "08:00",
            departure_date: date,
            route_from: "Kendari",
            route_to: "Pulau Bokori",
            capacity: 50,
            available_seats: 50,
            price: 25000,
            status: "active",
            description: "Keberangkatan pagi - Kapal Express",
          },
          {
            departure_time: "13:00",
            departure_date: date,
            route_from: "Kendari",
            route_to: "Pulau Bokori",
            capacity: 40,
            available_seats: 40,
            price: 25000,
            status: "active",
            description: "Keberangkatan siang - Kapal Reguler",
          },
          {
            departure_time: "16:30",
            departure_date: date,
            route_from: "Kendari",
            route_to: "Pulau Bokori",
            capacity: 60,
            available_seats: 60,
            price: 30000,
            status: "active",
            description: "Keberangkatan sore - Kapal Premium",
          },
        ];

        schedules.push(...dailySchedules);
      }

      // Tambahkan beberapa jadwal return (Bokori ke Kendari)
      for (let i = 0; i < 7; i++) {
        const date = today.add(i, "day").format("YYYY-MM-DD");

        const returnSchedules = [
          {
            departure_time: "10:00",
            departure_date: date,
            route_from: "Pulau Bokori",
            route_to: "Kendari",
            capacity: 50,
            available_seats: 50,
            price: 25000,
            status: "active",
            description: "Keberangkatan pagi - Return Trip",
          },
          {
            departure_time: "15:00",
            departure_date: date,
            route_from: "Pulau Bokori",
            route_to: "Kendari",
            capacity: 40,
            available_seats: 40,
            price: 25000,
            status: "active",
            description: "Keberangkatan siang - Return Trip",
          },
          {
            departure_time: "18:00",
            departure_date: date,
            route_from: "Pulau Bokori",
            route_to: "Kendari",
            capacity: 60,
            available_seats: 60,
            price: 30000,
            status: "active",
            description: "Keberangkatan sore - Return Premium",
          },
        ];

        schedules.push(...returnSchedules);
      }

      for (const scheduleData of schedules) {
        const existingSchedule = await Schedule.findOne({
          where: {
            departure_date: scheduleData.departure_date,
            departure_time: scheduleData.departure_time,
            route_from: scheduleData.route_from,
            route_to: scheduleData.route_to,
          },
        });

        if (!existingSchedule) {
          await Schedule.create(scheduleData);
          console.log(
            `✅ Schedule created: ${scheduleData.departure_date} ${scheduleData.departure_time} (${scheduleData.route_from} → ${scheduleData.route_to})`
          );
        } else {
          console.log(
            `⚠️  Schedule already exists: ${scheduleData.departure_date} ${scheduleData.departure_time}`
          );
        }
      }

      console.log("✅ Schedules seeding completed");
    } catch (error) {
      console.error("❌ Error seeding schedules:", error);
    }
  }

  static async seedAll() {
    console.log("🌱 Starting database seeding...");
    console.log("================================");

    await this.seedUsers();
    console.log("--------------------------------");
    await this.seedSchedules();

    console.log("================================");
    console.log("✅ Database seeding completed!");
    console.log("");
    console.log("📋 Default Login Credentials:");
    console.log("Admin: 081234567890 / admin123");
    console.log("Petugas: 081234567891 / petugas123");
    console.log("User: 081234567892 / user123");
    console.log("================================");
  }

  static async clearAll() {
    try {
      console.log("🗑️  Clearing all data...");

      await Schedule.destroy({ where: {} });
      await User.destroy({ where: {} });

      console.log("✅ All data cleared");
    } catch (error) {
      console.error("❌ Error clearing data:", error);
    }
  }
}

module.exports = Seeder;

// Jika file ini dijalankan langsung
if (require.main === module) {
  const { connectDB } = require("../db");

  const runSeeder = async () => {
    try {
      await connectDB();

      const command = process.argv[2];

      switch (command) {
        case "clear":
          await Seeder.clearAll();
          break;
        case "users":
          await Seeder.seedUsers();
          break;
        case "schedules":
          await Seeder.seedSchedules();
          break;
        default:
          await Seeder.seedAll();
      }

      process.exit(0);
    } catch (error) {
      console.error("❌ Seeder error:", error);
      process.exit(1);
    }
  };

  runSeeder();
}
