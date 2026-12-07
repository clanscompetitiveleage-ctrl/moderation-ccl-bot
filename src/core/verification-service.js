/**
 * Verification Service Manager
 * Handles initialization and lifecycle of the verification system
 */

const fs = require('fs');
const path = require('path');
const logger = require('./logger');

let verificationServer = null;
let verificationReady = false;

/**
 * Initialize verification system
 * @param {Object} config - Configuration object
 * @returns {Promise<Object>} Verification server instance or null
 */
async function initializeVerification(config) {
  if (!config.features.verificationEnabled) {
    logger.warn('Verification system disabled: MONGODB_URI not configured');
    verificationReady = false;
    return null;
  }

  logger.info('Initializing verification system...');

  try {
    // Step 1: Initialize MongoDB connection
    logger.info('Connecting to MongoDB for verification system...');
    const { connectDB } = require('../../Verify-sistem/database/connection');
    await connectDB();
    logger.success('MongoDB connection established');

    // Step 2: Initialize cleanup schedule
    logger.info('Starting verification cleanup schedule...');
    const { startCleanupSchedule } = require('../../Verify-sistem/utils/cleanupManager');
    startCleanupSchedule(30 * 60 * 1000); // 30 minutes
    logger.success('Cleanup schedule started');

    // Step 3: Initialize web server
    logger.info(`Starting verification web server on port ${config.web.port}...`);
    const webServerModule = require('../../Verify-sistem/web/server');
    
    const server = webServerModule.app.listen(config.web.port, '0.0.0.0', () => {
      logger.success(`Verification web server running on port ${config.web.port}`);
    });

    server.on('error', (err) => {
      if (err.code === 'EADDRINUSE') {
        logger.error(`Port ${config.web.port} is already in use`, {
          code: err.code,
          port: config.web.port,
        });
      } else {
        logger.error('Web server error', {
          error: err.message,
          code: err.code,
        });
      }
    });

    verificationServer = webServerModule;
    verificationReady = true;

    logger.success('Verification system initialized successfully');
    return verificationServer;
  } catch (error) {
    logger.error('Verification system initialization failed', {
      error: error.message,
      stack: error.stack,
    });
    logger.warn('Bot will run in moderation-only mode');
    verificationReady = false;
    return null;
  }
}

/**
 * Get verification server instance
 * @returns {Object|null} Verification server or null if not ready
 */
function getVerificationServer() {
  return verificationServer;
}

/**
 * Check if verification system is ready
 * @returns {boolean} True if verification system is initialized
 */
function isVerificationReady() {
  return verificationReady;
}

/**
 * Attach Discord client to verification server
 * @param {Client} client - Discord client
 */
function setDiscordClient(client) {
  if (verificationServer && verificationServer.setDiscordClient) {
    verificationServer.setDiscordClient(client);
    logger.debug('Discord client attached to verification server');
  }
}

module.exports = {
  initializeVerification,
  getVerificationServer,
  isVerificationReady,
  setDiscordClient,
};
