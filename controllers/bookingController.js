const Booking = require('../models/Booking');
const Property = require('../models/Property');
const User = require('../models/User');

exports.createBooking = async (req, res) => {
  try {
    // Expects: { customerName, contactNumber, bookingDate, propertyTitle, UserId, PropertyId }
    const booking = await Booking.create(req.body);
    res.json({ success: true, booking });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Get All Bookings (Admin View)
exports.getAllBookings = async (req, res) => {
  try {
    // Include Property data to show details in the Admin table
    const bookings = await Booking.findAll({
      include: [Property],
      order: [['createdAt', 'DESC']]
    });
    res.json(bookings);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Get Bookings for a Specific User (User Profile History)
exports.getUserBookings = async (req, res) => {
  try {
    const { userId } = req.params;
    const bookings = await Booking.findAll({
      where: { UserId: userId },
      include: [Property], // Fetch property details for the card
      order: [['createdAt', 'DESC']]
    });
    res.json(bookings);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Update Booking Status (Admin: Approve/Reject)
exports.updateBookingStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body; // Expects "Confirmed" or "Cancelled"

    const [updated] = await Booking.update({ status }, { where: { id } });

    if (updated) {
      res.json({ success: true, message: `Booking ${status}` });
    } else {
      res.status(404).json({ error: 'Booking not found' });
    }
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// Get Analytics Data (Real-time)
exports.getAnalytics = async (req, res) => {
  try {
    // 1. Total Bookings
    const totalBookings = await Booking.count();

    // 2. Total Revenue (Confirmed Bookings * Property Price)
    // Note: This assumes 1 night per booking as duration isn't stored yet.
    const confirmedBookings = await Booking.findAll({
      where: { status: 'Confirmed' },
      include: [Property]
    });

    const totalRevenue = confirmedBookings.reduce((sum, booking) => {
      // Handle case where property might be deleted (booking.Property is null)
      const price = booking.Property ? parseFloat(booking.Property.price) : 0;
      return sum + price;
    }, 0);

    // 3. New Listings (Total Properties)
    const newListings = await Property.count();

    // 4. Active Users (Total Users)
    const activeUsers = await User.count();

    // 5. Avg Booking Value
    const avgBookingValue = totalBookings > 0 ? (totalRevenue / totalBookings).toFixed(2) : 0;

    res.json({
      totalBookings,
      totalRevenue,
      newListings,
      activeUsers,
      avgBookingValue
    });
  } catch (err) {
    console.error("Analytics Error:", err);
    res.status(500).json({ error: err.message });
  }
};