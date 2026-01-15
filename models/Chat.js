const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Chat = sequelize.define('Chat', {
    // Participants stored as foreign keys via associations
    lastMessage: { type: DataTypes.TEXT, defaultValue: '' },
    lastUpdated: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
    // Store booking info as JSON for convenience (denormalized)
    bookingInfo: { type: DataTypes.JSON, allowNull: true }
});

module.exports = Chat;
