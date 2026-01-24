const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const User = sequelize.define('User', {
  fullName: { type: DataTypes.STRING },
  email: { type: DataTypes.STRING, unique: true },
  username: { type: DataTypes.STRING, allowNull: false, unique: true },
  password: { type: DataTypes.STRING, allowNull: false }, // In production, hash this!
  role: { type: DataTypes.STRING, defaultValue: 'user' }, // 'admin' or 'user'

  // KYC Verification Fields
  verificationTier: {
    type: DataTypes.INTEGER,
    defaultValue: 1,
    comment: 'Tier 1: Email/Phone, Tier 2: ID Verified, Tier 3: Property Verified + Video'
  },
  idDocumentUrl: { type: DataTypes.STRING },
  selfieUrl: { type: DataTypes.STRING },
  isIdVerified: { type: DataTypes.BOOLEAN, defaultValue: false },
  ownershipProofUrl: { type: DataTypes.STRING },
  isPropertyVerified: { type: DataTypes.BOOLEAN, defaultValue: false },
  verificationSubmittedAt: { type: DataTypes.DATE },
  verificationApprovedAt: { type: DataTypes.DATE }
});

module.exports = User;