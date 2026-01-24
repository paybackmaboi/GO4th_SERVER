const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const sequelize = require('./config/database');
require('dotenv').config();

// Import Models
const User = require('./models/User');
const Booking = require('./models/Booking');
const Property = require('./models/Property');
const Chat = require('./models/Chat');
const Message = require('./models/Message');
const FraudAlert = require('./models/FraudAlert');
const VerificationDocument = require('./models/VerificationDocument');
const MarketReport = require('./models/MarketReport');

// Import Scheduler
const { initScheduler } = require('./utils/scheduler');

// Import Routes
const authRoutes = require('./routes/authRoutes');
const propertyRoutes = require('./routes/propertyRoutes');
const bookingRoutes = require('./routes/bookingRoutes');
const aiRoutes = require('./routes/aiRoutes');
const chatRoutes = require('./routes/chatRoutes');
const trafficRoutes = require('./routes/trafficRoutes');
const superAdminRoutes = require('./routes/superAdminRoutes');
const fraudRoutes = require('./routes/fraudRoutes');
const verificationRoutes = require('./routes/verificationRoutes');

const app = express();

// Middleware
app.use(cors());
app.use(express.json());
// app.use(express.urlencoded({ extended: true })); 
app.use((req, res, next) => {
  if (!req.url.startsWith('/api/chats')) {
    console.log(`[REQUEST] ${req.method} ${req.url} ${req.headers['content-type']}`);
  }
  next();
});

// Ensure uploads directory exists
const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

app.use('/uploads', express.static(uploadDir)); // Serve uploaded files

// Health Check Route
app.get('/', (req, res) => {
  res.send('Server is running..');
});

// --- DEFINE ASSOCIATIONS (RELATIONSHIPS) ---
// User -> Property (Owner)
User.hasMany(Property, { foreignKey: 'ownerId' });
Property.belongsTo(User, { foreignKey: 'ownerId', as: 'owner' });

// User -> Booking
User.hasMany(Booking);
Booking.belongsTo(User);

// Property -> Booking
Property.hasMany(Booking);
Booking.belongsTo(Property);

// Chat Participants (Host and Guest)
User.hasMany(Chat, { foreignKey: 'hostId', as: 'hostedChats' });
User.hasMany(Chat, { foreignKey: 'guestId', as: 'guestChats' });
Chat.belongsTo(User, { foreignKey: 'hostId', as: 'host' });
Chat.belongsTo(User, { foreignKey: 'guestId', as: 'guest' });

// Chat -> Messages
Chat.hasMany(Message, { foreignKey: 'chatId' });
Message.belongsTo(Chat, { foreignKey: 'chatId' });

// Property -> FraudAlerts
Property.hasMany(FraudAlert, { foreignKey: 'propertyId' });
FraudAlert.belongsTo(Property, { foreignKey: 'propertyId' });

// User -> VerificationDocuments
User.hasMany(VerificationDocument, { foreignKey: 'userId' });
VerificationDocument.belongsTo(User, { foreignKey: 'userId' });

// User -> FraudAlerts (reporter)
User.hasMany(FraudAlert, { foreignKey: 'reportedBy', as: 'reportedAlerts' });
FraudAlert.belongsTo(User, { foreignKey: 'reportedBy', as: 'reporter' });
// -------------------------------------------

// Route Middleware
app.use('/api/properties', propertyRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/chats', chatRoutes);
app.use('/api/traffic', trafficRoutes);
app.use('/api/super-admin', superAdminRoutes);
app.use('/api/fraud', fraudRoutes);
app.use('/api/verification', verificationRoutes);

// Global Error Handler - Catches all unhandled errors
app.use((err, req, res, next) => {
  console.error('[GLOBAL ERROR]', err.stack || err);
  res.status(500).json({ error: err.message || 'Internal Server Error' });
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (reason, promise) => {
  console.error('[UNHANDLED REJECTION]', reason);
});

// Handle uncaught exceptions (prevent crash)
process.on('uncaughtException', (err) => {
  console.error('[UNCAUGHT EXCEPTION]', err);
});

// Log server exit
process.on('exit', (code) => {
  console.log(`[SERVER EXIT] Server is shutting down with code: ${code}`);
});

process.on('SIGINT', () => {
  console.log('[SERVER EXIT] Received SIGINT signal (Ctrl+C)');
  process.exit();
});

process.on('SIGTERM', () => {
  console.log('[SERVER EXIT] Received SIGTERM signal');
  process.exit();
});

// Database Sync & Server Start
const PORT = process.env.PORT || 5000;

// Try to connect and sync DB, but always start the HTTP server so the
// process doesn't exit silently when the DB is unreachable.
(async () => {
  try {
    await sequelize.authenticate();
    console.log('✅ MySQL Database Connected');

    try {
      // Schema is now synced - using alter: false to preserve data
      await sequelize.sync({ alter: false });
      console.log('✅ MySQL Database Synced with Relations');
    } catch (dbErr) {
      if (dbErr.original && dbErr.original.errno === 1069) { // ER_TOO_MANY_KEYS
        console.warn('⚠️  Database Sync Warning: Too many keys (ignoring, assuming schema exists).');
      } else {
        throw dbErr;
      }
    }

    // Auto-Create Admin Account
    try {
      const [admin, created] = await User.findOrCreate({
        where: { username: 'superadmin@gmail.com' },
        defaults: {
          password: 'password123',
          role: 'admin',
          fullName: 'Super Admin'
        }
      });

      if (created) console.log('👍 Admin Account Created: admin / password123');
    } catch (e) {
      console.error('Seeding Error:', e);
    }

    // Initialize scheduled jobs (occupancy cleanup)
    initScheduler();
  } catch (err) {
    console.error('❌ Database connection failed:', err);
  } finally {
    app.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));
  }
})();