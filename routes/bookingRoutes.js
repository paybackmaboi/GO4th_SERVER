const express = require('express');
const router = express.Router();
const bookingController = require('../controllers/bookingController');

router.post('/', bookingController.createBooking);
router.get('/analytics', bookingController.getAnalytics); // Analytics
router.get('/', bookingController.getAllBookings); // Admin
router.get('/user/:userId', bookingController.getUserBookings); // User History
router.put('/:id/status', bookingController.updateBookingStatus); // Admin Action

module.exports = router;