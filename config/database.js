const Sequelize = require('sequelize');
require('dotenv').config();

const sequelize = new Sequelize(
  process.env.DB_NAME || 'sinulog_db_1',
  process.env.DB_USER || 'root',
  process.env.DB_PASS || 'Johnmarvinsalazar&$',
  {
    host: process.env.DB_HOST || 'localhost',
    dialect: 'mysql',
  }
);

module.exports = sequelize;