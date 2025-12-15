const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Booking = sequelize.define('Booking', {
  customerName: { type: DataTypes.STRING, allowNull: false },
  contactNumber: { type: DataTypes.STRING, allowNull: false },
  bookingDate: { type: DataTypes.DATEONLY, allowNull: false },
  propertyTitle: { type: DataTypes.STRING }, // Snapshot of property name
  status: { type: DataTypes.STRING, defaultValue: 'Pending' }
});

module.exports = Booking;