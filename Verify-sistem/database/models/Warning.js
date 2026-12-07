const mongoose = require('mongoose');

const warningSchema = new mongoose.Schema({
  user_id: {
    type: String,
    required: true,
    index: true // Para búsquedas rápidas
  },
  guild_id: {
    type: String,
    required: true,
    index: true
  },
  reason: {
    type: String,
    required: true
  },
  date: {
    type: Date,
    default: Date.now,
    index: true // Para ordenar por fecha
  },
  moderator_id: {
    type: String,
    required: true
  },
  // Índice compuesto para búsquedas por usuario + servidor
  __v: { type: Number, select: false }
}, { 
  collection: 'warnings',
  timestamps: false
});

// Índice compuesto para búsquedas frecuentes
warningSchema.index({ user_id: 1, guild_id: 1 });
warningSchema.index({ guild_id: 1, date: -1 });

module.exports = mongoose.model('Warning', warningSchema);
