const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const User = sequelize.define('User', {
  fullName: { type: DataTypes.STRING },
  email: { type: DataTypes.STRING, unique: true },
  username: { type: DataTypes.STRING, allowNull: false, unique: true },
  password: { type: DataTypes.STRING, allowNull: false }, // In production, hash this!
  role: { type: DataTypes.STRING, defaultValue: 'user' } // 'admin' or 'user'
});

module.exports = User;