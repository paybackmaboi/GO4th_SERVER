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

// Add virtual field to get primary album image
Property.prototype.getPrimaryAlbumImage = async function() {
  const PropertyAlbum = require('./PropertyAlbum');
  return await PropertyAlbum.findOne({
    where: { 
      propertyId: this.id,
      isPrimary: true 
    }
  });
};

// Add method to get all album images
Property.prototype.getAlbumImages = async function() {
  const PropertyAlbum = require('./PropertyAlbum');
  return await PropertyAlbum.findAll({
    where: { propertyId: this.id },
    order: [['order', 'ASC']]
  });
};

module.exports = Property;