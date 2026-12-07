/**
 * Environment Configuration with Validation
 * Validates and provides access to all environment variables
 */

const requiredVars = [
  'DISCORD_TOKEN',
  'APPLICATION_ID',
  'GUILD_ID',
];

const optionalVars = [
  'LOGS_CHANNEL_ID',
  'MOD_ROLE_ID',
  'PERSIST_ROLE_ID',
  'STAFF_ROLE_ID',
  'LOA_ROLE_ID',
  'AUDIT_CHANNEL_ID',
  'LOA_APPROVAL_CHANNEL_ID',
  'AUTO_KICK_WARNS',
  'MONGODB_URI',
  'WEB_PORT',
  'PORT',
  'WEB_URL',
  'ROBLOX_MIN_ACCOUNT_AGE_DAYS',
];

/**
 * Validate environment variables on startup
 * @throws {Error} if required variables are missing
 */
function validateEnv() {
  const missing = [];

  requiredVars.forEach(varName => {
    if (!process.env[varName]) {
      missing.push(varName);
    }
  });

  if (missing.length > 0) {
    console.error('❌ Missing required environment variables:', missing.join(', '));
    console.error('📄 Please configure .env file with required variables');
    process.exit(1);
  }

  console.log('✅ Environment validation passed');
}

/**
 * Get all configuration
 * @returns {Object} Configuration object
 */
function getConfig() {
  return {
    // Discord
    discord: {
      token: process.env.DISCORD_TOKEN,
      applicationId: process.env.APPLICATION_ID,
      guildId: process.env.GUILD_ID,
      logsChannelId: process.env.LOGS_CHANNEL_ID,
    },
    
    // Roles
    roles: {
      modRoleId: process.env.MOD_ROLE_ID,
      persistRoleId: process.env.PERSIST_ROLE_ID,
      staffRoleId: process.env.STAFF_ROLE_ID,
      loaRoleId: process.env.LOA_ROLE_ID,
    },
    
    // Channels
    channels: {
      auditChannelId: process.env.AUDIT_CHANNEL_ID,
      loaApprovalChannelId: process.env.LOA_APPROVAL_CHANNEL_ID,
    },
    
    // Moderation
    moderation: {
      autoKickWarns: parseInt(process.env.AUTO_KICK_WARNS || '7', 10),
    },
    
    // Database
    database: {
      mongoUri: process.env.MONGODB_URI,
      useMongoDb: !!(
        process.env.MONGODB_URI &&
        process.env.MONGODB_URI !== 'mongodb+srv://username:password@cluster.mongodb.net/clans-bot?retryWrites=true&w=majority'
      ),
    },
    
    // Web Server
    web: {
      port: parseInt(process.env.PORT || process.env.WEB_PORT || '3001', 10),
      url: process.env.WEB_URL || 'http://localhost:3001',
    },
    
    // Verification
    verification: {
      robloxMinAccountAge: parseInt(process.env.ROBLOX_MIN_ACCOUNT_AGE_DAYS || '60', 10),
    },
    
    // Feature Flags
    features: {
      verificationEnabled: !!process.env.MONGODB_URI,
      webServerEnabled: !!process.env.MONGODB_URI,
    },
  };
}

module.exports = {
  validateEnv,
  getConfig,
};
