const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Property = sequelize.define('Property', {
  title: { type: DataTypes.STRING, allowNull: false },
  price: { type: DataTypes.DECIMAL(10, 2), allowNull: false },
  location: { type: DataTypes.STRING, allowNull: false },
  description: { type: DataTypes.TEXT },
  category: { 
    type: DataTypes.STRING, 
    defaultValue: 'Transient' // 'Transient', 'View Deck', 'Parking'
  },
  imageUrl: { type: DataTypes.STRING },
});

module.exports = Property;