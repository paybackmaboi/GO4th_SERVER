const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Property = sequelize.define('Property', {
  title: { type: DataTypes.STRING, allowNull: false },
  price: { type: DataTypes.DECIMAL(10, 2), allowNull: false },
  location: { type: DataTypes.STRING, allowNull: false },
  description: { type: DataTypes.TEXT },
  category: {
    type: DataTypes.STRING,
    defaultValue: 'Transient'
  },
  imageUrl: { type: DataTypes.STRING },

  // Fraud Detection & Verification Fields
  riskScore: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    comment: '0-100 score, higher = more suspicious'
  },
  isFlagged: { type: DataTypes.BOOLEAN, defaultValue: false },
  flagReason: { type: DataTypes.TEXT },
  livenessVideoUrl: { type: DataTypes.STRING },
  isVerified: { type: DataTypes.BOOLEAN, defaultValue: false },
  verifiedAt: { type: DataTypes.DATE },

  // AI Analysis Results
  aiImageAnalysis: { type: DataTypes.TEXT, comment: 'JSON string of image analysis results' },
  aiDescriptionAnalysis: { type: DataTypes.TEXT, comment: 'JSON string of NLP analysis results' },
  priceAnomalyDetected: { type: DataTypes.BOOLEAN, defaultValue: false },
  marketAveragePrice: { type: DataTypes.DECIMAL(10, 2) },

  // Occupancy Management
  unavailableDates: {
    type: DataTypes.TEXT,
    defaultValue: '[]',
    comment: 'JSON array of {checkIn, checkOut, bookingId} objects',
    get() {
      const raw = this.getDataValue('unavailableDates');
      return raw ? JSON.parse(raw) : [];
    },
    set(value) {
      this.setDataValue('unavailableDates', JSON.stringify(value));
    }
  }
});

module.exports = Property;