#!/usr/bin/env node
/**
 * Discord Bot - Main Entry Point (v2.0 Refactored)
 * 
 * Architecture:
 * 1. Load and validate environment configuration
 * 2. Initialize core services (logger, database, verification)
 * 3. Initialize Discord client with commands and events
 * 4. Setup error handling and graceful shutdown
 */

require('dotenv').config();

const logger = require('./core/logger');
const { validateEnv, getConfig } = require('./config/environment');
const { initializeVerification, setDiscordClient } = require('./core/verification-service');
const { initializeDatabase } = require('./core/database-manager');
const {
  initializeClient,
  loadPrefixCommands,
  loadSlashCommands,
  loadEvents,
  setupClientHandlers,
} = require('./core/discord-client');
const { setupInteractionHandlers } = require('./handlers/interaction-handler');

const path = require('path');

/**
 * Main application initialization
 */
async function main() {
  try {
    logger.info('╔════════════════════════════════════════╗');
    logger.info('║   Discord Moderation Bot - v2.0        ║');
    logger.info('║   Starting up...                       ║');
    logger.info('╚════════════════════════════════════════╝');

    // Step 1: Validate environment
    logger.info('\n[Step 1/5] Validating environment configuration...');
    validateEnv();
    const config = getConfig();
    logger.info('Environment configuration loaded successfully');

    // Step 2: Initialize verification system (optional, but critical for web features)
    logger.info('\n[Step 2/5] Initializing verification system...');
    const verificationServer = await initializeVerification(config);
    if (verificationServer) {
      logger.success('Verification system ready');
    } else {
      logger.warn('Verification system disabled - running in moderation-only mode');
    }

    // Step 3: Initialize database
    logger.info('\n[Step 3/5] Initializing database...');
    const warnsDatabase = await initializeDatabase(config.database);
    // Expose globally for commands to access
    global.warnsDatabase = warnsDatabase;
    logger.success('Database initialized and accessible');

    // Step 4: Initialize Discord client
    logger.info('\n[Step 4/5] Setting up Discord client...');
    const client = initializeClient();
    setupClientHandlers(client);

    // Load commands
    const commandsDir = path.join(__dirname, 'commands');
    loadPrefixCommands(client, commandsDir);
    
    // Load slash commands from verification system if available
    const slashCommandsDir = path.join(__dirname, '../Verify-sistem/commands');
    loadSlashCommands(client, slashCommandsDir);

    // Load events
    const eventsDir = path.join(__dirname, 'events');
    loadEvents(client, eventsDir);

    // Setup interaction handlers (slash commands, buttons, etc.)
    setupInteractionHandlers(client, config);

    // Attach Discord client to verification server
    if (verificationServer) {
      setDiscordClient(client);
    }

    // Make client globally accessible
    global.discordClient = client;

    // Step 5: Login to Discord
    logger.info('\n[Step 5/5] Connecting to Discord...');
    const token = config.discord.token;
    if (!token) {
      throw new Error('DISCORD_TOKEN is not configured');
    }

    await client.login(token);

    logger.success('\n╔════════════════════════════════════════╗');
    logger.success('║   Bot successfully started!            ║');
    logger.success('╚════════════════════════════════════════╝\n');

  } catch (error) {
    logger.error('Fatal error during startup', {
      error: error.message,
      stack: error.stack,
    });
    process.exit(1);
  }
}

// Handle graceful shutdown
process.on('SIGINT', () => {
  logger.info('Received SIGINT, shutting down gracefully...');
  process.exit(0);
});

process.on('SIGTERM', () => {
  logger.info('Received SIGTERM, shutting down gracefully...');
  process.exit(0);
});

// Start the application
main();
