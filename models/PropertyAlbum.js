const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');
const Property = require('./Property');

const PropertyAlbum = sequelize.define('PropertyAlbum', {
  propertyId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: Property,
      key: 'id'
    }
  },
  imageUrl: {
    type: DataTypes.STRING,
    allowNull: false
  },
  isPrimary: {
    type: DataTypes.BOOLEAN,
    defaultValue: false
  },
  caption: {
    type: DataTypes.STRING
  },
  order: {
    type: DataTypes.INTEGER,
    defaultValue: 0
  }
});

// Set up associations
Property.hasMany(PropertyAlbum, { foreignKey: 'propertyId', onDelete: 'CASCADE' });
PropertyAlbum.belongsTo(Property, { foreignKey: 'propertyId' });

module.exports = PropertyAlbum;