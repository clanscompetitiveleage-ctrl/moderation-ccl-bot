const mongoose = require('mongoose');

const guildConfigSchema = new mongoose.Schema({
  guildId: {
    type: String,
    required: true,
    unique: true,
  },
  // Roles y Canales
  verificationRoleId: String,
  verificationChannelId: String,
  logChannelId: String,
  
  // Configuración de Apodo/Nickname - Opciones Predeterminadas
  nicknameOption: {
    type: String,
    enum: ['option1', 'option2', 'option3', 'option4', 'disabled'],
    default: 'option1',
    description: 'Opción predeterminada para el nickname'
  },
  nicknameProtectionEnabled: {
    type: Boolean,
    default: true,
    description: 'Proteger nicknames contra cambios manuales'
  },
  
  // Configuración Avanzada
  prefix: {
    type: String,
    default: '!',
  },
  requirementsText: String,
  welcomeMessage: String,
  
  // Timestamps
  createdAt: {
    type: Date,
    default: Date.now,
  },
  updatedAt: {
    type: Date,
    default: Date.now,
  },
});

// Middleware para actualizar updatedAt
guildConfigSchema.pre('save', function(next) {
  this.updatedAt = new Date();
  next();
});

module.exports = mongoose.model('GuildConfig', guildConfigSchema);
