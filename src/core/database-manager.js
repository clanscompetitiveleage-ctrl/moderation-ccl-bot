/**
 * Database Manager
 * Abstracts database operations and handles both MongoDB and SQLite
 */

const logger = require('./logger');

let warnsDatabase = null;

/**
 * Initialize database based on configuration
 * @param {Object} config - Database configuration
 * @returns {Promise<Object>} Database instance
 */
async function initializeDatabase(config) {
  logger.info('Initializing database layer...');

  try {
    if (config.useMongoDb) {
      logger.info('Using MongoDB for warns storage');
      try {
        // Wait for MongoDB connection to be ready (initialized by verification system)
        await new Promise(resolve => setTimeout(resolve, 3000));

        const mongoDatabase = require('../utils/database-mongo');
        await mongoDatabase.initDatabase();
        warnsDatabase = mongoDatabase;
        logger.success('MongoDB database initialized');
        return warnsDatabase;
      } catch (mongoError) {
        logger.warn('MongoDB initialization failed, falling back to SQLite', {
          error: mongoError.message,
        });
        // Fall through to SQLite
      }
    }

    // Use SQLite as fallback or primary
    logger.info('Using SQLite for warns storage');
    const sqliteDatabase = require('../utils/database');
    await sqliteDatabase.initDatabase();
    warnsDatabase = sqliteDatabase;
    logger.success('SQLite database initialized');
    return warnsDatabase;
  } catch (error) {
    logger.error('Failed to initialize database', {
      error: error.message,
      stack: error.stack,
    });
    throw error;
  }
}

/**
 * Get the initialized database instance
 * @returns {Object} Database instance
 */
function getDatabase() {
  if (!warnsDatabase) {
    throw new Error('Database not initialized. Call initializeDatabase first.');
  }
  return warnsDatabase;
}

module.exports = {
  initializeDatabase,
  getDatabase,
};
