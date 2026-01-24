const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const MarketReport = sequelize.define('MarketReport', {
    title: {
        type: DataTypes.STRING,
        allowNull: false
    },
    content: {
        type: DataTypes.TEXT,
        allowNull: false
    },
    type: {
        type: DataTypes.ENUM('Demand', 'News', 'Alert'),
        defaultValue: 'Demand'
    },
    targetAudience: {
        type: DataTypes.ENUM('all', 'owners', 'users'),
        defaultValue: 'all'
    },
    priority: {
        type: DataTypes.ENUM('High', 'Medium', 'Low'),
        defaultValue: 'Medium'
    },
    isPublished: {
        type: DataTypes.BOOLEAN,
        defaultValue: true
    }
});

module.exports = MarketReport;
