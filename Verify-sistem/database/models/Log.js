const mongoose = require('mongoose');

const logSchema = new mongoose.Schema({
  guildId: String,
  discordId: String,
  discordUsername: String,
  linkedAccount: String,
  action: {
    type: String,
    enum: ['verified', 'unverified', 'role_updated', 'role_removed'],
    default: 'verified',
  },
  timestamp: {
    type: Date,
    default: Date.now,
  },
  details: mongoose.Schema.Types.Mixed,
});

// Crear índice para mejor rendimiento de búsquedas
logSchema.index({ guildId: 1, timestamp: -1 });

module.exports = mongoose.model('Log', logSchema);
