const mongoose = require('mongoose');

const verificationSchema = new mongoose.Schema({
  code: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  discordId: {
    type: String,
    required: true
  },
  discordUsername: String,
  guildId: String,
  robloxUsername: {
    type: String,
    sparse: true
  },
  robloxId: {
    type: String,
    sparse: true
  },
  verified: {
    type: Boolean,
    default: false
  },
  createdAt: {
    type: Date,
    default: Date.now,
    expires: 900 // Auto-delete after 15 minutes
  },
  verifiedAt: Date,
  expiresAt: Date
});

module.exports = mongoose.model('Verification', verificationSchema);
