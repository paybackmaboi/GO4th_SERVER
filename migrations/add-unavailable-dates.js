/**
 * Migration to add unavailableDates column to Properties table
 * Run with: node migrations/add-unavailable-dates.js
 */

const sequelize = require('../config/database');

async function migrate() {
    try {
        await sequelize.authenticate();
        console.log('✅ Connected to database');

        // Check if column exists first
        const [results] = await sequelize.query(`
      SELECT COLUMN_NAME 
      FROM INFORMATION_SCHEMA.COLUMNS 
      WHERE TABLE_NAME = 'Properties' AND COLUMN_NAME = 'unavailableDates'
    `);

        if (results.length > 0) {
            console.log('ℹ️ Column unavailableDates already exists');
            process.exit(0);
        }

        // Add the column
        await sequelize.query(`
      ALTER TABLE Properties 
      ADD COLUMN unavailableDates TEXT
    `);

        console.log('✅ Added unavailableDates column to Properties table');
        process.exit(0);
    } catch (err) {
        console.error('❌ Migration failed:', err.message);
        process.exit(1);
    }
}

migrate();
