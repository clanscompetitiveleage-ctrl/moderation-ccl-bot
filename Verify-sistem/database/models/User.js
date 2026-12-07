const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  discordId: {
    type: String,
    required: true,
    unique: true,
  },
  discordUsername: String,
  linkedAccount: String, // Cuenta vinculada (Roblox u otro)
  role: {
    type: String,
    default: 'unverified',
  },
  guildId: String,
  linkedAt: {
    type: Date,
    default: Date.now,
  },
  lastUpdated: {
    type: Date,
    default: Date.now,
  },
  status: {
    type: String,
    enum: ['verified', 'unverified', 'banned'],
    default: 'unverified',
  },
  // Nickname protegido por el bot
  protectedNickname: {
    type: String,
    description: 'Nickname asignado por el bot y protegido contra cambios'
  },
  nicknameProtected: {
    type: Boolean,
    default: false,
    description: 'Flag para indicar si el nickname está protegido'
  },
});

module.exports = mongoose.model('User', userSchema);
