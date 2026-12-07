// MongoDB-based warns database (recommended for Railway)
// This module provides the same interface as database.js but uses MongoDB for persistence

let Warning = null;

// Initialize - connect to MongoDB Warning model
const initDatabase = async () => {
  try {
    // Import Warning model - requires mongoose to be already initialized
    // by the verification system in Verify-sistem/database/connection.js
    Warning = require('../../Verify-sistem/database/models/Warning');
    console.log('✅ MongoDB warnings database initialized');
  } catch (error) {
    console.error('❌ Error initializing MongoDB warnings database:', error.message);
    console.warn('⚠️ Falling back to SQLite for warns (data will be lost on redeploy)');
    throw error;
  }
};

// Warns
const addWarn = async (userId, guildId, reason, moderatorId) => {
  try {
    if (!Warning) {
      throw new Error('MongoDB not initialized');
    }

    const warning = new Warning({
      user_id: userId,
      guild_id: guildId,
      reason: reason,
      moderator_id: moderatorId,
      date: new Date()
    });

    const saved = await warning.save();
    console.log(`✅ Warn added: ID=${saved._id}, User=${userId}, Guild=${guildId}, Reason="${reason}"`);
    return saved._id;
  } catch (error) {
    console.error('❌ Error adding warn to MongoDB:', error.message);
    throw error;
  }
};

const getWarns = async (userId, guildId) => {
  try {
    if (!Warning) {
      console.error('❌ MongoDB not initialized');
      return [];
    }

    const warns = await Warning.find({
      user_id: userId,
      guild_id: guildId
    }).sort({ date: -1 }).lean();

    // Convert MongoDB format to match SQLite format
    const formattedWarns = warns.map(warn => ({
      id: warn._id.toString(),
      user_id: warn.user_id,
      guild_id: warn.guild_id,
      reason: warn.reason,
      date: warn.date.toISOString(),
      moderator_id: warn.moderator_id
    }));

    console.log(`📋 Retrieved ${formattedWarns.length} warn(s) for User=${userId}, Guild=${guildId}`);
    return formattedWarns;
  } catch (error) {
    console.error('❌ Error getting warns from MongoDB:', error.message);
    return [];
  }
};

const countWarns = async (userId, guildId) => {
  try {
    if (!Warning) {
      console.error('❌ MongoDB not initialized');
      return 0;
    }

    const count = await Warning.countDocuments({
      user_id: userId,
      guild_id: guildId
    });

    console.log(`📊 Warn count: ${count} for User=${userId}, Guild=${guildId}`);
    return count;
  } catch (error) {
    console.error('❌ Error counting warns in MongoDB:', error.message);
    return 0;
  }
};

const removeWarn = async (warnId) => {
  try {
    if (!Warning) {
      throw new Error('MongoDB not initialized');
    }

    await Warning.findByIdAndDelete(warnId);
    console.log(`✅ Warn removed: ID=${warnId}`);
    return true;
  } catch (error) {
    console.error('❌ Error removing warn from MongoDB:', error.message);
    throw error;
  }
};

const clearWarns = async (userId, guildId) => {
  try {
    if (!Warning) {
      throw new Error('MongoDB not initialized');
    }

    const result = await Warning.deleteMany({
      user_id: userId,
      guild_id: guildId
    });

    console.log(`✅ Warns cleared: ${result.deletedCount} warns deleted for User=${userId}, Guild=${guildId}`);
    return true;
  } catch (error) {
    console.error('❌ Error clearing warns from MongoDB:', error.message);
    throw error;
  }
};

// Debug helper
const getStatistics = async () => {
  try {
    if (!Warning) {
      return { status: 'error', message: 'MongoDB not initialized' };
    }

    const totalWarns = await Warning.countDocuments({});
    const totalUsers = await Warning.distinct('user_id');
    
    return {
      status: 'ok',
      total_warns: totalWarns,
      total_users: totalUsers.length,
      database: 'MongoDB',
      collection: 'warnings'
    };
  } catch (error) {
    return { status: 'error', message: error.message };
  }
};

module.exports = {
  initDatabase,
  addWarn,
  getWarns,
  countWarns,
  removeWarn,
  clearWarns,
  getStatistics
};
