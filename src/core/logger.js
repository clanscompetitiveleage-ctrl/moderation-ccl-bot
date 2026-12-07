/**
 * Structured Logger
 * Provides consistent logging across the application
 */

const fs = require('fs');
const path = require('path');

const logsDir = path.join(__dirname, '../../logs');

// Ensure logs directory exists
if (!fs.existsSync(logsDir)) {
  fs.mkdirSync(logsDir, { recursive: true });
}

const LOG_LEVELS = {
  ERROR: 'ERROR',
  WARN: 'WARN',
  INFO: 'INFO',
  DEBUG: 'DEBUG',
  SUCCESS: 'SUCCESS',
};

const LOG_COLORS = {
  ERROR: '\x1b[31m',    // Red
  WARN: '\x1b[33m',     // Yellow
  INFO: '\x1b[36m',     // Cyan
  DEBUG: '\x1b[35m',    // Magenta
  SUCCESS: '\x1b[32m',  // Green
  RESET: '\x1b[0m',     // Reset
};

/**
 * Format log message with timestamp and level
 * @param {string} level - Log level
 * @param {string} message - Log message
 * @param {object} meta - Additional metadata
 * @returns {string} Formatted log message
 */
function formatLog(level, message, meta = {}) {
  const timestamp = new Date().toISOString();
  const color = LOG_COLORS[level] || '';
  const reset = LOG_COLORS.RESET;
  
  let output = `${color}[${timestamp}] [${level}]${reset} ${message}`;
  
  if (Object.keys(meta).length > 0) {
    output += ` ${JSON.stringify(meta)}`;
  }
  
  return output;
}

/**
 * Write log to file
 * @param {string} level - Log level
 * @param {string} message - Log message
 * @param {object} meta - Additional metadata
 */
function writeToFile(level, message, meta = {}) {
  const timestamp = new Date().toISOString();
  const logEntry = {
    timestamp,
    level,
    message,
    ...(Object.keys(meta).length > 0 && { meta }),
  };
  
  const logFile = path.join(logsDir, `${level.toLowerCase()}.log`);
  const allLogsFile = path.join(logsDir, 'all.log');
  
  try {
    fs.appendFileSync(logFile, JSON.stringify(logEntry) + '\n');
    fs.appendFileSync(allLogsFile, JSON.stringify(logEntry) + '\n');
  } catch (err) {
    console.error('Failed to write to log file:', err.message);
  }
}

/**
 * Log an error
 * @param {string} message - Log message
 * @param {object} meta - Additional metadata
 */
function error(message, meta = {}) {
  const formatted = formatLog(LOG_LEVELS.ERROR, message, meta);
  console.error(formatted);
  writeToFile(LOG_LEVELS.ERROR, message, meta);
}

/**
 * Log a warning
 * @param {string} message - Log message
 * @param {object} meta - Additional metadata
 */
function warn(message, meta = {}) {
  const formatted = formatLog(LOG_LEVELS.WARN, message, meta);
  console.warn(formatted);
  writeToFile(LOG_LEVELS.WARN, message, meta);
}

/**
 * Log info
 * @param {string} message - Log message
 * @param {object} meta - Additional metadata
 */
function info(message, meta = {}) {
  const formatted = formatLog(LOG_LEVELS.INFO, message, meta);
  console.log(formatted);
  writeToFile(LOG_LEVELS.INFO, message, meta);
}

/**
 * Log debug
 * @param {string} message - Log message
 * @param {object} meta - Additional metadata
 */
function debug(message, meta = {}) {
  if (process.env.DEBUG === 'true') {
    const formatted = formatLog(LOG_LEVELS.DEBUG, message, meta);
    console.log(formatted);
    writeToFile(LOG_LEVELS.DEBUG, message, meta);
  }
}

/**
 * Log success
 * @param {string} message - Log message
 * @param {object} meta - Additional metadata
 */
function success(message, meta = {}) {
  const formatted = formatLog(LOG_LEVELS.SUCCESS, message, meta);
  console.log(formatted);
  writeToFile(LOG_LEVELS.SUCCESS, message, meta);
}

module.exports = {
  error,
  warn,
  info,
  debug,
  success,
};
