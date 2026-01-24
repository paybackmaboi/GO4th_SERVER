const express = require('express');
const router = express.Router();
const bookingController = require('../controllers/bookingController');

// Core booking endpoints
router.post('/', bookingController.createBooking);
router.get('/analytics', bookingController.getAnalytics);
router.get('/', bookingController.getAllBookings);
router.get('/user/:userId', bookingController.getUserBookings);
router.put('/:id/status', bookingController.updateBookingStatus);

// Escrow endpoints
router.get('/:id/escrow', bookingController.getEscrowStatus);
router.post('/escrow/release', bookingController.releaseEscrow);

// Dispute endpoints
router.post('/:id/dispute', bookingController.reportDispute);
router.put('/:id/dispute/resolve', bookingController.resolveDispute);

module.exports = router;