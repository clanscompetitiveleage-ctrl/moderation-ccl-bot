const mongoose = require('mongoose');

const staffSchema = new mongoose.Schema({
  // Identificación
  discordId: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  guildId: {
    type: String,
    required: true,
    index: true
  },
  discordUsername: String,
  discordDisplayName: String,
  
  // Rol en el staff
  staffRole: {
    type: String,
    enum: ['helper', 'moderator', 'senior_moderator', 'admin', 'manager'],
    default: 'helper'
  },
  
  // Nivel de escalada de permisos
  level: {
    type: Number,
    enum: [0, 1, 2, 3],
    default: 0,
    description: '0=Helper, 1=Trial Mod, 2=Mod, 3=Senior Mod'
  },
  
  promotedAt: {
    type: Date,
    description: 'Fecha de última promoción'
  },
  
  promotedBy: {
    type: String,
    description: 'ID del admin que promovió'
  },
  
  // Estado del staff
  status: {
    type: String,
    enum: ['active', 'loa', 'suspended', 'inactive'],
    default: 'active'
  },
  
  // Sistema de Strikes
  strikes: [{
    _id: mongoose.Schema.Types.ObjectId,
    reason: {
      type: String,
      required: true
    },
    issuedBy: {
      type: String, // Discord ID del moderador que emitió el strike
      required: true
    },
    date: {
      type: Date,
      default: Date.now
    },
    status: {
      type: String,
      enum: ['active', 'dismissed', 'appealed'],
      default: 'active'
    },
    appealed: {
      status: String, // 'pending', 'approved', 'rejected'
      reason: String,
      submittedAt: Date,
      decidedAt: Date,
      decidedBy: String
    }
  }],
  
  // Leave of Absence (LOA)
  loa: {
    active: {
      type: Boolean,
      default: false
    },
    type: {
      type: String,
      enum: ['vacation', 'personal', 'medical', 'other'],
      description: 'Tipo de LOA'
    },
    startDate: Date,
    endDate: Date,
    reason: String,
    approvedBy: String,
    approvalDate: Date,
    notes: String,
    removedRoles: [String] // Roles removidos durante LOA para restaurar después
  },
  
  // Historial
  joinedAt: {
    type: Date,
    default: Date.now
  },
  promotions: [{
    date: Date,
    promotedTo: String,
    promotedBy: String,
    reason: String
  }],
  demotions: [{
    date: Date,
    demotedFrom: String,
    demotedBy: String,
    reason: String
  }],
  
  // Estadísticas
  stats: {
    totalWarns: {
      type: Number,
      default: 0
    },
    totalBans: {
      type: Number,
      default: 0
    },
    totalKicks: {
      type: Number,
      default: 0
    },
    totalActions: {
      type: Number,
      default: 0
    },
    lastActionDate: Date
  },
  
  // Timestamps
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

// Middleware para actualizar updatedAt
staffSchema.pre('save', function(next) {
  this.updatedAt = new Date();
  next();
});

// Método para agregar un strike
staffSchema.methods.addStrike = function(reason, issuedById) {
  this.strikes.push({
    reason,
    issuedBy: issuedById,
    date: new Date(),
    status: 'active'
  });
  
  // Contar strikes activos
  const activeStrikes = this.strikes.filter(s => s.status === 'active').length;
  
  return {
    success: true,
    strikeCount: activeStrikes,
    totalStrikes: this.strikes.length
  };
};

// Método para contar strikes activos
staffSchema.methods.getActiveStrikes = function() {
  return this.strikes.filter(s => s.status === 'active');
};

// Método para activar LOA
staffSchema.methods.setLOA = function(loaData) {
  this.loa = {
    active: true,
    type: loaData.type || 'other',
    startDate: loaData.startDate || new Date(),
    endDate: loaData.endDate,
    reason: loaData.reason || 'Not specified',
    approvedBy: loaData.approvedBy,
    approvalDate: new Date(),
    notes: loaData.notes || ''
  };
  this.status = 'loa';
  return { success: true, message: 'LOA activated successfully' };
};

// Método para desactivar LOA
staffSchema.methods.removeLOA = function() {
  this.loa = {
    active: false
  };
  this.status = 'active';
  return { success: true, message: 'LOA removed, staff is active again' };
};

// Método para obtener información resumida
staffSchema.methods.getSummary = function() {
  const activeStrikes = this.getActiveStrikes().length;
  
  return {
    discordId: this.discordId,
    username: this.discordUsername,
    role: this.staffRole,
    level: this.level,
    status: this.status,
    activeStrikes: activeStrikes,
    totalStrikes: this.strikes.length,
    loaActive: this.loa.active,
    loaEndDate: this.loa.endDate,
    joinedDate: this.joinedAt,
    totalActions: this.stats.totalActions
  };
};

// Método para promocionar
staffSchema.methods.promote = function(newLevel, promotedBy) {
  if (newLevel < 0 || newLevel > 3) {
    return { success: false, message: 'Invalid level' };
  }
  
  const oldLevel = this.level;
  this.level = newLevel;
  this.promotedAt = new Date();
  this.promotedBy = promotedBy;
  
  return {
    success: true,
    message: `Promoted from level ${oldLevel} to level ${newLevel}`,
    oldLevel,
    newLevel
  };
};

// Método para degradar
staffSchema.methods.demote = function(newLevel, demotedBy) {
  if (newLevel < 0 || newLevel > 3) {
    return { success: false, message: 'Invalid level' };
  }
  
  const oldLevel = this.level;
  this.level = newLevel;
  
  return {
    success: true,
    message: `Demoted from level ${oldLevel} to level ${newLevel}`,
    oldLevel,
    newLevel
  };
};

// Método para obtener nombre del nivel
staffSchema.methods.getLevelName = function() {
  const levels = {
    0: 'Helper',
    1: 'Trial Mod',
    2: 'Moderator',
    3: 'Senior Moderator'
  };
  return levels[this.level] || 'Unknown';
};

module.exports = mongoose.model('Staff', staffSchema);
