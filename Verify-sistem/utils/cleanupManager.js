const Verification = require('../database/models/Verification');

/**
 * Run cleanup schedule for expired codes every X minutes
 * @param {number} intervalMs - Interval in milliseconds (default: 30 min)
 */
function startCleanupSchedule(intervalMs = 30 * 60 * 1000) {
  console.log('🧹 Automatic cleanup system started');
  
  // Execute cleanup after 5 seconds (give MongoDB time to connect)
  setTimeout(cleanupExpiredVerifications, 5000);
  
  // Then execute every X minutes
  setInterval(cleanupExpiredVerifications, intervalMs);
}

/**
 * Delete expired verification codes
 */
async function cleanupExpiredVerifications() {
  try {
    const result = await Verification.deleteMany({
      expiresAt: { $lt: new Date() },
      verified: false // Only cleanup unused codes
    });

    if (result.deletedCount > 0) {
      console.log(`🧹 Cleanup: ${result.deletedCount} expired codes deleted`);
    }
  } catch (error) {
    if (error.name === 'MongooseError' && error.message.includes('buffering timed out')) {
      console.warn('⚠️ MongoDB not connected yet, will retry next interval');
    } else if (error.message?.includes('topology')) {
      console.warn('⚠️ MongoDB not ready, skipping cleanup');
    } else {
      console.error('❌ Error in verification cleanup:', error.message);
    }
  }
}

module.exports = {
  startCleanupSchedule,
  cleanupExpiredVerifications
};
