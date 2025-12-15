const express = require('express');
const cors = require('cors');
const sequelize = require('./config/database');
const authRoutes = require('./routes/authRoutes');
require('dotenv').config();

// Import Routes
const propertyRoutes = require('./routes/propertyRoutes');
const aiRoutes = require('./routes/aiRoutes');

const bookingController = require('./controllers/bookingController'); // Direct for simplicity or make a route file
const User = require('./models/User'); // Import to sync
const Booking = require('./models/Booking'); // Import to sync
const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Route Middleware
// This prefixes all property routes with /api/properties
app.use('/api/properties', propertyRoutes);
// This prefixes all AI routes with /api/ai
app.use('/api/ai', aiRoutes);
app.use('/api/auth', authRoutes);
app.post('/api/bookings', bookingController.createBooking);
app.get('/api/bookings', bookingController.getAllBookings);

// Database Sync & Server Start
const PORT = process.env.PORT || 5000;

sequelize.sync({ force: true })
  .then(() => {
    console.log('✅ MySQL Database Connected & Synced');
    app.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));
  })
  .catch((err) => {
    console.error('❌ Database connection failed:', err);
  });