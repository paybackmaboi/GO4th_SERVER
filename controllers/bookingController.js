const Booking = require('../models/Booking');
const Property = require('../models/Property');
const User = require('../models/User');
const { Op } = require('sequelize');

/**
 * Create a new booking with escrow payment hold
 */
exports.createBooking = async (req, res) => {
  try {
    const {
      customerName, contactNumber, bookingDate,
      propertyTitle, UserId, PropertyId, userId, propertyId,
      checkInDate, paymentAmount
    } = req.body;

    const finalUserId = UserId || userId;
    const finalPropertyId = PropertyId || propertyId;

    // Calculate escrow release date (24 hours after check-in)
    const checkIn = checkInDate ? new Date(checkInDate) : new Date(bookingDate);
    const escrowReleaseDate = new Date(checkIn.getTime() + 24 * 60 * 60 * 1000);

    const booking = await Booking.create({
      customerName,
      contactNumber,
      bookingDate,
      propertyTitle,
      UserId: finalUserId,
      PropertyId: finalPropertyId,
      checkInDate: checkIn,
      paymentAmount: paymentAmount || 0,
      paymentStatus: paymentAmount ? 'HELD' : 'PENDING',
      escrowHeldAt: paymentAmount ? new Date() : null,
      escrowReleaseDate
    });

    console.log(`[BOOKING] Created booking ${booking.id} with escrow status: ${booking.paymentStatus}`);

    res.json({
      success: true,
      booking,
      escrowInfo: {
        status: booking.paymentStatus,
        heldAt: booking.escrowHeldAt,
        releaseDate: escrowReleaseDate,
        message: paymentAmount
          ? 'Payment is held securely until 24 hours after check-in'
          : 'Payment pending'
      }
    });
  } catch (err) {
    console.error('[BOOKING] Create error:', err);
    res.status(500).json({ error: err.message });
  }
};

/**
 * Get All Bookings (Admin) or Owner Bookings (if ownerId provided)
 */
exports.getAllBookings = async (req, res) => {
  try {
    const { ownerId } = req.query;
    let whereClause = {};
    let includeClause = [
      { model: User }, // Guest details
      { model: Property } // Property details
    ];

    // If ownerId is provided, filter bookings where the property belongs to this owner
    if (ownerId) {
      includeClause = [
        { model: User },
        {
          model: Property,
          where: { ownerId: ownerId } // Filter by property owner
        }
      ];
    }

    const bookings = await Booking.findAll({
      where: whereClause,
      include: includeClause,
      order: [['createdAt', 'DESC']]
    });
    res.json(bookings);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

/**
 * Get Bookings for a Specific User (User Profile History)
 */
exports.getUserBookings = async (req, res) => {
  try {
    const { userId } = req.params;
    const bookings = await Booking.findAll({
      where: { UserId: userId },
      include: [Property],
      order: [['createdAt', 'DESC']]
    });
    res.json(bookings);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

/**
 * Update Booking Status (Admin: Approve/Reject)
 */
exports.updateBookingStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const booking = await Booking.findByPk(id, { include: [Property] });
    if (!booking) {
      return res.status(404).json({ error: 'Booking not found' });
    }

    const updateData = { status };

    // Handle payment status based on booking status
    if (status === 'Cancelled' && booking.paymentStatus === 'HELD') {
      updateData.paymentStatus = 'REFUNDED';
      console.log(`[BOOKING] Refunding escrow for cancelled booking ${id}`);
    }

    await booking.update(updateData);

    // === OCCUPANCY MANAGEMENT ===
    const property = await Property.findByPk(booking.PropertyId);
    if (property) {
      let unavailable = property.unavailableDates || [];

      if (status === 'Confirmed') {
        // Add dates to unavailable list
        const checkIn = booking.checkInDate || booking.bookingDate;
        const checkOut = booking.checkOutDate || new Date(new Date(checkIn).getTime() + 24 * 60 * 60 * 1000);
        unavailable.push({
          checkIn: checkIn,
          checkOut: checkOut,
          bookingId: booking.id
        });
        await property.update({ unavailableDates: unavailable });
        console.log(`[OCCUPANCY] Property ${property.id} marked occupied: ${checkIn} - ${checkOut}`);
      } else if (status === 'Cancelled') {
        // Remove dates from unavailable list
        unavailable = unavailable.filter(d => d.bookingId !== booking.id);
        await property.update({ unavailableDates: unavailable });
        console.log(`[OCCUPANCY] Property ${property.id} dates released for cancelled booking ${booking.id}`);
      }
    }

    res.json({ success: true, message: `Booking ${status}`, booking });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

/**
 * Report a dispute for a booking (Guest)
 */
exports.reportDispute = async (req, res) => {
  try {
    const { id } = req.params;
    const { reason, reportedBy } = req.body;

    const booking = await Booking.findByPk(id);
    if (!booking) {
      return res.status(404).json({ error: 'Booking not found' });
    }

    if (booking.disputeStatus !== 'NONE') {
      return res.status(400).json({ error: 'Dispute already exists for this booking' });
    }

    // Check if within 24h window after check-in
    const now = new Date();
    const checkIn = new Date(booking.checkInDate || booking.bookingDate);
    const windowEnd = new Date(checkIn.getTime() + 24 * 60 * 60 * 1000);

    if (now > windowEnd) {
      return res.status(400).json({
        error: 'Dispute window has expired (24h after check-in)',
        windowEnd
      });
    }

    await booking.update({
      disputeStatus: 'OPEN',
      disputeReason: reason,
      disputeOpenedAt: now,
      paymentStatus: 'HELD' // Keep funds frozen
    });

    console.log(`[BOOKING] Dispute opened for booking ${id}: ${reason}`);

    res.json({
      success: true,
      message: 'Dispute reported. Funds are frozen pending investigation.',
      booking
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

/**
 * Resolve a dispute (Admin)
 */
exports.resolveDispute = async (req, res) => {
  try {
    const { id } = req.params;
    const { resolution, adminNotes } = req.body; // 'REFUND' or 'RELEASE'

    const booking = await Booking.findByPk(id);
    if (!booking) {
      return res.status(404).json({ error: 'Booking not found' });
    }

    if (booking.disputeStatus !== 'OPEN' && booking.disputeStatus !== 'UNDER_REVIEW') {
      return res.status(400).json({ error: 'No active dispute to resolve' });
    }

    const updateData = {
      disputeStatus: resolution === 'REFUND' ? 'RESOLVED_REFUND' : 'RESOLVED_RELEASE',
      disputeResolvedAt: new Date(),
      paymentStatus: resolution === 'REFUND' ? 'REFUNDED' : 'RELEASED'
    };

    if (resolution === 'RELEASE') {
      updateData.escrowReleasedAt = new Date();
    }

    await booking.update(updateData);

    console.log(`[BOOKING] Dispute resolved for ${id}: ${resolution}`);

    res.json({
      success: true,
      message: `Dispute resolved: ${resolution === 'REFUND' ? 'Guest refunded' : 'Host paid'}`,
      booking
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

/**
 * Release escrow funds (Manual or Cron trigger)
 */
exports.releaseEscrow = async (req, res) => {
  try {
    const { bookingId } = req.body;

    // If bookingId specified, release single booking
    if (bookingId) {
      const booking = await Booking.findByPk(bookingId);
      if (!booking) {
        return res.status(404).json({ error: 'Booking not found' });
      }

      if (booking.paymentStatus !== 'HELD') {
        return res.status(400).json({ error: 'Booking is not in HELD status' });
      }

      if (booking.disputeStatus === 'OPEN') {
        return res.status(400).json({ error: 'Cannot release funds while dispute is open' });
      }

      await booking.update({
        paymentStatus: 'RELEASED',
        escrowReleasedAt: new Date()
      });

      return res.json({ success: true, message: 'Escrow released', booking });
    }

    // Auto-release all eligible bookings
    const now = new Date();
    const eligibleBookings = await Booking.findAll({
      where: {
        paymentStatus: 'HELD',
        disputeStatus: 'NONE',
        escrowReleaseDate: { [Op.lte]: now }
      }
    });

    let releasedCount = 0;
    for (const booking of eligibleBookings) {
      await booking.update({
        paymentStatus: 'RELEASED',
        escrowReleasedAt: now
      });
      releasedCount++;
      console.log(`[ESCROW] Auto-released funds for booking ${booking.id}`);
    }

    res.json({
      success: true,
      message: `Released escrow for ${releasedCount} bookings`,
      releasedCount
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

/**
 * Get escrow status for a booking
 */
exports.getEscrowStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const booking = await Booking.findByPk(id, {
      attributes: [
        'id', 'paymentAmount', 'paymentStatus',
        'escrowHeldAt', 'escrowReleaseDate', 'escrowReleasedAt',
        'disputeStatus', 'disputeReason', 'disputeOpenedAt'
      ]
    });

    if (!booking) {
      return res.status(404).json({ error: 'Booking not found' });
    }

    const now = new Date();
    const releaseDate = new Date(booking.escrowReleaseDate);
    const hoursUntilRelease = Math.max(0, (releaseDate - now) / (1000 * 60 * 60));

    res.json({
      ...booking.toJSON(),
      hoursUntilRelease: hoursUntilRelease.toFixed(1),
      canDispute: booking.paymentStatus === 'HELD' && hoursUntilRelease > 0,
      statusMessage: getEscrowStatusMessage(booking)
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

function getEscrowStatusMessage(booking) {
  switch (booking.paymentStatus) {
    case 'PENDING': return 'Awaiting payment';
    case 'HELD':
      if (booking.disputeStatus === 'OPEN') return 'Funds frozen - dispute under review';
      return 'Payment secured in escrow';
    case 'RELEASED': return 'Payment released to host';
    case 'REFUNDED': return 'Payment refunded to guest';
    default: return 'Unknown status';
  }
}

/**
 * Get Analytics Data (Real-time) with escrow metrics
 */
exports.getAnalytics = async (req, res) => {
  try {
    const totalBookings = await Booking.count();

    // Revenue from RELEASED payments only
    const releasedBookings = await Booking.findAll({
      where: { paymentStatus: 'RELEASED' }
    });
    const releasedRevenue = releasedBookings.reduce((sum, b) =>
      sum + parseFloat(b.paymentAmount || 0), 0);

    // Escrow held amount
    const heldBookings = await Booking.findAll({
      where: { paymentStatus: 'HELD' }
    });
    const escrowHeld = heldBookings.reduce((sum, b) =>
      sum + parseFloat(b.paymentAmount || 0), 0);

    // Pending disputes
    const pendingDisputes = await Booking.count({
      where: { disputeStatus: 'OPEN' }
    });

    // Legacy revenue calculation for backward compatibility
    const confirmedBookings = await Booking.findAll({
      where: { status: 'Confirmed' },
      include: [Property]
    });
    const totalRevenue = confirmedBookings.reduce((sum, booking) => {
      const price = booking.Property ? parseFloat(booking.Property.price) : 0;
      return sum + price;
    }, 0);

    const newListings = await Property.count();
    const activeUsers = await User.count();
    const avgBookingValue = totalBookings > 0 ? (totalRevenue / totalBookings).toFixed(2) : 0;

    res.json({
      totalBookings,
      totalRevenue,
      releasedRevenue,
      escrowHeld,
      pendingDisputes,
      newListings,
      activeUsers,
      avgBookingValue
    });
  } catch (err) {
    console.error("Analytics Error:", err);
    res.status(500).json({ error: err.message });
  }
};
