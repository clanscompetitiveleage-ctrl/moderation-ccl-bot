const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');

let db = null;

const dbPath = path.join(__dirname, '../../warns.db');

// Initialize database
const initDatabase = async () => {
  const SQL = await initSqlJs();
  
  try {
    if (fs.existsSync(dbPath)) {
      console.log(`📂 Loading existing database from: ${dbPath}`);
      const filebuffer = fs.readFileSync(dbPath);
      db = new SQL.Database(filebuffer);
      console.log(`✅ Database loaded successfully (${filebuffer.length} bytes)`);
    } else {
      console.log(`📂 Creating new database at: ${dbPath}`);
      db = new SQL.Database();
    }
  } catch (error) {
    console.error(`❌ Error loading database: ${error.message}`);
    console.warn('⚠️ Creating fresh database instance (previous data may be lost)');
    db = new SQL.Database();
  }

  // Initialize tables
  try {
    db.run(`
      CREATE TABLE IF NOT EXISTS warnings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id TEXT NOT NULL,
        guild_id TEXT NOT NULL,
        reason TEXT NOT NULL,
        date TEXT NOT NULL,
        moderator_id TEXT NOT NULL
      );
    `);
    
    const saved = saveDatabase();
    if (saved) {
      console.log('✅ Database schema initialized and saved');
    } else {
      console.warn('⚠️ Database schema initialized but save failed - data may not persist');
    }
  } catch (error) {
    console.error(`❌ Error initializing database schema: ${error.message}`);
    throw error;
  }
};

const saveDatabase = () => {
  try {
    if (!db) {
      console.error('❌ Database not initialized');
      return false;
    }
    const data = db.export();
    const buffer = Buffer.from(data);
    fs.writeFileSync(dbPath, buffer);
    console.log(`💾 Database saved successfully at ${dbPath}`);
    return true;
  } catch (error) {
    console.error(`❌ Error saving database at ${dbPath}:`, error.message);
    console.error('   This may cause data loss if the process crashes!');
    return false;
  }
};

// Warns
const addWarn = (userId, guildId, reason, moderatorId) => {
  try {
    if (!db) {
      throw new Error('Database not initialized');
    }
    
    const date = new Date().toISOString(); // Use ISO 8601 instead of toLocaleString
    db.run('INSERT INTO warnings (user_id, guild_id, reason, date, moderator_id) VALUES (?, ?, ?, ?, ?)', 
      [userId, guildId, reason, date, moderatorId]);
    
    const saved = saveDatabase();
    if (!saved) {
      throw new Error('Failed to save database after adding warn');
    }
    
    const result = db.exec('SELECT last_insert_rowid() as id');
    const newId = result.length > 0 ? result[0].values[0][0] : null;
    
    console.log(`✅ Warn added: ID=${newId}, User=${userId}, Guild=${guildId}, Reason="${reason}"`);
    return newId;
  } catch (error) {
    console.error('❌ Error adding warn:', error.message);
    throw error;
  }
};

const getWarns = (userId, guildId) => {
  try {
    if (!db) {
      console.error('❌ Database not initialized');
      return [];
    }
    
    const result = db.exec('SELECT * FROM warnings WHERE user_id = ? AND guild_id = ? ORDER BY id DESC', [userId, guildId]);
    if (result.length === 0) {
      console.log(`📋 No warns found for User=${userId}, Guild=${guildId}`);
      return [];
    }
    
    const warns = result[0].values.map(row => ({
      id: row[0],
      user_id: row[1],
      guild_id: row[2],
      reason: row[3],
      date: row[4],
      moderator_id: row[5]
    }));
    
    console.log(`📋 Retrieved ${warns.length} warn(s) for User=${userId}, Guild=${guildId}`);
    return warns;
  } catch (error) {
    console.error('❌ Error getting warns:', error.message);
    return [];
  }
};

const countWarns = (userId, guildId) => {
  try {
    if (!db) {
      console.error('❌ Database not initialized');
      return 0;
    }
    
    const result = db.exec('SELECT COUNT(*) as count FROM warnings WHERE user_id = ? AND guild_id = ?', [userId, guildId]);
    const count = result.length > 0 ? result[0].values[0][0] : 0;
    
    console.log(`📊 Warn count: ${count} for User=${userId}, Guild=${guildId}`);
    return count;
  } catch (error) {
    console.error('❌ Error counting warns:', error.message);
    return 0;
  }
};

const removeWarn = (warnId) => {
  try {
    if (!db) {
      throw new Error('Database not initialized');
    }
    
    db.run('DELETE FROM warnings WHERE id = ?', [warnId]);
    const saved = saveDatabase();
    
    if (!saved) {
      throw new Error('Failed to save database after removing warn');
    }
    
    console.log(`✅ Warn removed: ID=${warnId}`);
    return true;
  } catch (error) {
    console.error('❌ Error removing warn:', error.message);
    throw error;
  }
};

const clearWarns = (userId, guildId) => {
  try {
    if (!db) {
      throw new Error('Database not initialized');
    }
    
    // Get count before deleting for logging
    const countBefore = db.exec('SELECT COUNT(*) as count FROM warnings WHERE user_id = ? AND guild_id = ?', [userId, guildId]);
    const count = countBefore.length > 0 ? countBefore[0].values[0][0] : 0;
    
    db.run('DELETE FROM warnings WHERE user_id = ? AND guild_id = ?', [userId, guildId]);
    const saved = saveDatabase();
    
    if (!saved) {
      throw new Error('Failed to save database after clearing warns');
    }
    
    console.log(`✅ Warns cleared: ${count} warns deleted for User=${userId}, Guild=${guildId}`);
    return true;
  } catch (error) {
    console.error('❌ Error clearing warns:', error.message);
    throw error;
  }
};

module.exports = {
  initDatabase,
  addWarn,
  getWarns,
  countWarns,
  removeWarn,
  clearWarns,
  // Debug helper
  getStatistics: () => {
    try {
      if (!db) return { status: 'error', message: 'Database not initialized' };
      
      const result = db.exec('SELECT COUNT(*) as total_warns, COUNT(DISTINCT user_id) as total_users FROM warnings');
      if (result.length === 0) {
        return { status: 'ok', total_warns: 0, total_users: 0, db_path: dbPath };
      }
      
      return {
        status: 'ok',
        total_warns: result[0].values[0][0],
        total_users: result[0].values[0][1],
        db_path: dbPath,
        db_exists: fs.existsSync(dbPath),
        db_size: fs.existsSync(dbPath) ? fs.statSync(dbPath).size : 0
      };
    } catch (error) {
      return { status: 'error', message: error.message };
    }
  }
};
