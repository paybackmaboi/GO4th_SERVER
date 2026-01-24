/**
 * Scheduled Jobs for Property Occupancy Management
 * Uses node-cron to run daily cleanup of expired unavailable dates
 */

const cron = require('node-cron');
const Property = require('../models/Property');

/**
 * Cleanup expired unavailable dates from all properties
 * Runs daily at midnight
 */
function cleanupExpiredDates() {
    console.log('[SCHEDULER] Running daily occupancy cleanup...');

    (async () => {
        try {
            const properties = await Property.findAll();
            const now = new Date();
            let cleanedCount = 0;

            for (const property of properties) {
                const unavailable = property.unavailableDates || [];
                const filtered = unavailable.filter(d => {
                    const checkOut = new Date(d.checkOut);
                    return checkOut > now;
                });

                if (filtered.length !== unavailable.length) {
                    await property.update({ unavailableDates: filtered });
                    cleanedCount++;
                    console.log(`[SCHEDULER] Cleaned expired dates for property ${property.id}`);
                }
            }

            console.log(`[SCHEDULER] Cleanup complete. Updated ${cleanedCount} properties.`);
        } catch (err) {
            console.error('[SCHEDULER] Cleanup error:', err);
        }
    })();
}

/**
 * Initialize all scheduled jobs
 */
function initScheduler() {
    // Run daily at 00:00 (midnight)
    cron.schedule('0 0 * * *', () => {
        cleanupExpiredDates();
    });

    console.log('✅ Scheduler initialized (daily occupancy cleanup at midnight)');

    // Also run once on startup to clean any stale data
    cleanupExpiredDates();
}

module.exports = { initScheduler, cleanupExpiredDates };
