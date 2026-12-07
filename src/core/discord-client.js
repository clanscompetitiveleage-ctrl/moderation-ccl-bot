/**
 * Discord Client Initialization and Setup
 * Handles all Discord.js client setup, command loading, and event registration
 */

const {
  Client,
  GatewayIntentBits,
  Collection,
  ActivityType,
} = require('discord.js');
const fs = require('fs');
const path = require('path');
const logger = require('./logger');

/**
 * Initialize Discord client with required intents
 * @returns {Client} Initialized Discord client
 */
function initializeClient() {
  logger.info('Initializing Discord client...');

  const client = new Client({
    intents: [
      GatewayIntentBits.Guilds,
      GatewayIntentBits.GuildMembers,
      GatewayIntentBits.GuildMessages,
      GatewayIntentBits.MessageContent,
      GatewayIntentBits.DirectMessages,
    ],
  });

  // Initialize commands collection
  client.commands = new Collection();
  client.prefixes = [',', ';'];

  return client;
}

/**
 * Load prefix-based commands from a directory
 * @param {Client} client - Discord client
 * @param {string} commandsDir - Directory path containing command folders
 */
function loadPrefixCommands(client, commandsDir) {
  logger.info('Loading prefix commands...');

  try {
    const folders = fs.readdirSync(commandsDir);
    let loadedCount = 0;

    for (const folder of folders) {
      const folderPath = path.join(commandsDir, folder);
      
      // Skip if not a directory
      if (!fs.statSync(folderPath).isDirectory()) {
        continue;
      }

      const commandFiles = fs.readdirSync(folderPath).filter(file => file.endsWith('.js'));

      for (const file of commandFiles) {
        try {
          const filePath = path.join(folderPath, file);
          const command = require(filePath);

          // Validate command structure
          if (!command.name || !command.execute) {
            logger.warn(`Invalid command structure in ${file}`, {
              hasName: !!command.name,
              hasExecute: !!command.execute,
            });
            continue;
          }

          client.commands.set(command.name, command);
          logger.debug(`Loaded prefix command: ${command.name}`, { file });
          loadedCount++;
        } catch (err) {
          logger.error(`Error loading command ${file}`, {
            error: err.message,
            stack: err.stack,
          });
        }
      }
    }

    logger.success(`Prefix commands loaded: ${loadedCount} commands`);
  } catch (err) {
    logger.error('Error loading prefix commands', {
      error: err.message,
      directory: commandsDir,
    });
  }
}

/**
 * Load slash commands from a directory
 * @param {Client} client - Discord client
 * @param {string} commandsDir - Directory path containing slash command files
 */
function loadSlashCommands(client, commandsDir) {
  logger.info('Loading slash commands...');

  if (!fs.existsSync(commandsDir)) {
    logger.warn(`Slash commands directory does not exist: ${commandsDir}`);
    return;
  }

  try {
    const commandFiles = fs.readdirSync(commandsDir).filter(file => file.endsWith('.js'));
    let loadedCount = 0;

    for (const file of commandFiles) {
      try {
        const filePath = path.join(commandsDir, file);
        const command = require(filePath);

        // Validate slash command structure
        if (!command.data || !command.data.toJSON || !command.execute) {
          logger.warn(`Invalid slash command structure in ${file}`, {
            hasData: !!command.data,
            hasExecute: !!command.execute,
          });
          continue;
        }

        const commandName = command.data.name;
        client.commands.set(commandName, command);
        logger.debug(`Loaded slash command: ${commandName}`, { file });
        loadedCount++;
      } catch (err) {
        logger.error(`Error loading slash command ${file}`, {
          error: err.message,
          stack: err.stack,
        });
      }
    }

    logger.success(`Slash commands loaded: ${loadedCount} commands`);
  } catch (err) {
    logger.error('Error loading slash commands', {
      error: err.message,
      directory: commandsDir,
    });
  }
}

/**
 * Load events from a directory
 * @param {Client} client - Discord client
 * @param {string} eventsDir - Directory path containing event files
 */
function loadEvents(client, eventsDir) {
  logger.info('Loading events...');

  if (!fs.existsSync(eventsDir)) {
    logger.warn(`Events directory does not exist: ${eventsDir}`);
    return;
  }

  try {
    const eventFiles = fs.readdirSync(eventsDir).filter(file => file.endsWith('.js'));
    let loadedCount = 0;

    for (const file of eventFiles) {
      try {
        const filePath = path.join(eventsDir, file);
        const event = require(filePath);

        // Validate event structure
        if (!event.name || !event.execute) {
          logger.warn(`Invalid event structure in ${file}`, {
            hasName: !!event.name,
            hasExecute: !!event.execute,
          });
          continue;
        }

        if (event.once) {
          client.once(event.name, (...args) => event.execute(client, ...args));
        } else {
          client.on(event.name, (...args) => event.execute(client, ...args));
        }

        logger.debug(`Loaded event: ${event.name}`, { file });
        loadedCount++;
      } catch (err) {
        logger.error(`Error loading event ${file}`, {
          error: err.message,
          stack: err.stack,
        });
      }
    }

    logger.success(`Events loaded: ${loadedCount} events`);
  } catch (err) {
    logger.error('Error loading events', {
      error: err.message,
      directory: eventsDir,
    });
  }
}

/**
 * Set up basic client event handlers
 * @param {Client} client - Discord client
 */
function setupClientHandlers(client) {
  logger.info('Setting up client handlers...');

  // Ready event
  client.once('ready', () => {
    logger.success(`Bot connected as ${client.user.tag}`);
    client.user.setActivity('Moderación', { type: ActivityType.Watching });
  });

  // Error handling
  client.on('error', error => {
    if (error.message?.includes('Cannot convert undefined or null to object')) {
      return; // Ignore this specific error
    }
    logger.error('Discord client error', {
      error: error.message,
      stack: error.stack,
    });
  });

  process.on('unhandledRejection', error => {
    if (error?.message?.includes('Cannot convert undefined or null to object')) {
      return;
    }
    logger.error('Unhandled promise rejection', {
      error: error?.message || String(error),
    });
  });

  process.on('uncaughtException', error => {
    if (error?.message?.includes('Cannot convert undefined or null to object')) {
      return;
    }
    logger.error('Uncaught exception', {
      error: error?.message || String(error),
      stack: error?.stack,
    });
  });

  logger.success('Client handlers configured');
}

module.exports = {
  initializeClient,
  loadPrefixCommands,
  loadSlashCommands,
  loadEvents,
  setupClientHandlers,
};
