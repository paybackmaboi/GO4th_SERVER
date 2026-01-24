const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Booking = sequelize.define('Booking', {
  customerName: { type: DataTypes.STRING, allowNull: false },
  contactNumber: { type: DataTypes.STRING, allowNull: false },
  bookingDate: { type: DataTypes.DATEONLY, allowNull: false },
  checkInDate: { type: DataTypes.DATE },
  checkOutDate: { type: DataTypes.DATE },
  // Keeping propertyTitle as a snapshot in case Property is deleted later
  propertyTitle: { type: DataTypes.STRING },
  status: { type: DataTypes.STRING, defaultValue: 'Pending' },

  // Escrow Payment Fields (GO4th Guarantee)
  paymentAmount: { type: DataTypes.DECIMAL(10, 2) },
  paymentStatus: {
    type: DataTypes.ENUM('PENDING', 'HELD', 'RELEASED', 'REFUNDED'),
    defaultValue: 'PENDING',
    comment: 'HELD = Money in escrow, RELEASED = Paid to host'
  },
  escrowHeldAt: { type: DataTypes.DATE },
  escrowReleaseDate: { type: DataTypes.DATE, comment: '24h after check-in' },
  escrowReleasedAt: { type: DataTypes.DATE },

  // Dispute Handling
  disputeStatus: {
    type: DataTypes.ENUM('NONE', 'OPEN', 'UNDER_REVIEW', 'RESOLVED_REFUND', 'RESOLVED_RELEASE'),
    defaultValue: 'NONE'
  },
  disputeReason: { type: DataTypes.TEXT },
  disputeOpenedAt: { type: DataTypes.DATE },
  disputeResolvedAt: { type: DataTypes.DATE }
});

module.exports = Booking;