const { EmbedBuilder } = require('discord.js');

/**
 * Buscar usuario por ID, mención o nombre de usuario
 * @param {Guild} guild - El servidor
 * @param {string} identifier - ID, mención o nombre del usuario
 * @returns {Promise<GuildMember|null>} El miembro encontrado o null
 */
const findUser = async (guild, identifier) => {
  if (!identifier) return null;

  identifier = String(identifier).trim();

  // Si es mención
  if (identifier.startsWith('<@')) {
    try {
      const id = identifier.replace(/[<@!>]/g, '');
      return await guild.members.fetch(id);
    } catch {
      return null;
    }
  }

  // Si es número (ID)
  if (/^\d+$/.test(identifier)) {
    try {
      return await guild.members.fetch(identifier);
    } catch {
      return null;
    }
  }

  // Búsqueda por nombre de usuario (username o display name)
  const identifierLower = identifier.toLowerCase();
  
  // Búsqueda exacta en cache primero
  let member = guild.members.cache.find(
    m => m.user.username.toLowerCase() === identifierLower || 
         m.displayName.toLowerCase() === identifierLower
  );
  if (member) return member;

  // Búsqueda parcial en cache
  member = guild.members.cache.find(
    m => m.user.username.toLowerCase().includes(identifierLower) || 
         m.displayName.toLowerCase().includes(identifierLower)
  );
  if (member) return member;

  return null;
};

/**
 * Buscar rol por nombre o ID
 * @param {Guild} guild - El servidor
 * @param {string} identifier - ID o nombre del rol
 * @returns {Role|null} El rol encontrado o null
 */
const findRole = (guild, identifier) => {
  if (!identifier) return null;

  identifier = String(identifier).trim().toLowerCase();

  // Si es número (ID)
  if (/^\d+$/.test(identifier)) {
    return guild.roles.cache.get(identifier) || null;
  }

  // Búsqueda exacta
  let role = guild.roles.cache.find(r => r.name.toLowerCase() === identifier);
  if (role) return role;

  // Búsqueda parcial
  role = guild.roles.cache.find(r => r.name.toLowerCase().includes(identifier));
  if (role) return role;

  return null;
};

/**
 * Crear embed de log estándar - Diseño minimalista y profesional
 * @param {string} action - Acción realizada
 * @param {string} title - Título del embed
 * @param {User} user - Usuario afectado
 * @param {User|null} moderator - Moderador que realizó la acción
 * @param {string} reason - Razón de la acción
 * @param {string} duration - Duración (para timeouts)
 * @param {number|null} caseId - ID del caso
 * @returns {EmbedBuilder} El embed formateado
 */
const createLogEmbed = (action, title, user, moderator = null, reason = '', duration = '', caseId = null) => {
  // UN SOLO COLOR MINIMALISTA PARA TODO
  const EMBED_COLOR = '#2F3136';
  
  // Mapeo de emojis personalizados del servidor (SOLO UNO POR ACCIÓN)
  const actionEmojis = {
    'BAN': '<:emoji:1553786170302013590>',
    'KICK': '<:emoji:1553786201948029008>',
    'TIMEOUT': '<:emoji:1553786263369416805>',
    'MUTE': '<:emoji:1553786559260795011>',
    'WARN': '<:emoji:1553786499064012901>',
    'UNBAN': '<:emoji:1553786467409469470>',
    'UNMUTE': '<:emoji:1553786234407747676>',
    'UNTIMEOUT': '<:emoji:1553786339261030440>',
    'LOCK': '<:emoji:1553786410819919923>',
    'UNLOCK': '<:emoji:1553786467409469470>',
    'DEAFEN': '<:emoji:1553786559260795011>',
    'UNDEAFEN': '<:emoji:1553786234407747676>',
    'VERIFY': '<:emoji:1553786467409469470>',
    'ROLE': '<:emoji:1553786234407747676>'
  };

  const emoji = actionEmojis[action] || '';

  const embed = new EmbedBuilder()
    .setColor(EMBED_COLOR)
    .setTimestamp();

  // Título simple y limpio
  if (emoji) {
    embed.setDescription(`${emoji} **${title.toUpperCase()}**`);
  } else {
    embed.setDescription(`**${title.toUpperCase()}**`);
  }

  // Información estructurada y limpia
  let fieldValue = '';
  
  // Usuario objetivo
  fieldValue += `**Usuario:** ${user.toString()} (\`${user.tag}\`)\n`;
  fieldValue += `**ID:** \`${user.id}\`\n`;
  
  // Moderador
  if (moderator) {
    fieldValue += `**Moderador:** ${moderator.toString()} (\`${moderator.tag}\`)\n`;
  }
  
  // Razón
  if (reason) {
    fieldValue += `**Razón:** ${reason}\n`;
  }
  
  // Duración
  if (duration) {
    fieldValue += `**Duración:** \`${duration}\`\n`;
  }
  
  // Case ID
  if (caseId) {
    fieldValue += `**Caso:** \`#${caseId}\`\n`;
  }
  
  // Timestamp
  fieldValue += `**Timestamp:** <t:${Math.floor(Date.now() / 1000)}:R>`;

  embed.addFields({
    name: '\u200B',
    value: fieldValue,
    inline: false
  });

  // Footer simple y profesional
  embed.setFooter({
    text: 'MODERATION SYSTEM • DUELS CLANS'
  });

  return embed;
};

/**
 * Enviar log al canal designado
 * @param {Guild} guild - El servidor
 * @param {EmbedBuilder} embed - El embed a enviar
 * @returns {Promise<void>}
 */
const sendLog = async (guild, embed) => {
  try {
    const logsChannelId = process.env.LOGS_CHANNEL_ID;
    if (!logsChannelId) return;

    const channel = guild.channels.cache.get(logsChannelId);
    if (channel?.isTextBased()) {
      await channel.send({ embeds: [embed] });
    }
  } catch (error) {
    console.error('❌ Error al enviar log:', error);
  }
};

/**
 * Parsear tiempo en formato (3d, 1h, 30m)
 * @param {string} timeStr - String de tiempo
 * @returns {number|null} Milisegundos o null si es inválido
 */
const parseTime = (timeStr) => {
  if (!timeStr) return null;

  timeStr = timeStr.toLowerCase().trim();
  let multiplier = 1;

  if (timeStr.endsWith('d')) {
    multiplier = 86400;
    timeStr = timeStr.slice(0, -1);
  } else if (timeStr.endsWith('h')) {
    multiplier = 3600;
    timeStr = timeStr.slice(0, -1);
  } else if (timeStr.endsWith('m')) {
    multiplier = 60;
    timeStr = timeStr.slice(0, -1);
  }

  const value = parseInt(timeStr);
  if (isNaN(value)) return null;

  const ms = value * multiplier * 1000;
  
  // Discord máximo es 28 días (2419200000 ms)
  if (ms > 2419200000) return null;
  
  return ms; // Retornar en ms
};

/**
 * Verificar si un miembro tiene permisos de moderador/staff
 * @param {GuildMember} member - El miembro a verificar
 * @returns {boolean} True si es moderador o staff
 */
const isModerator = (member) => {
  if (!member) return false;
  
  // Owner siempre tiene permiso
  if (member.guild.ownerId === member.id) return true;
  
  // Admins tienen permiso
  if (member.permissions.has('Administrator')) return true;

  // Verificar MOD_ROLE_ID
  const modRoleId = process.env.MOD_ROLE_ID;
  if (modRoleId && member.roles.cache.has(modRoleId)) {
    return true;
  }

  // Verificar STAFF_ROLE_ID
  const staffRoleId = process.env.STAFF_ROLE_ID;
  if (staffRoleId && member.roles.cache.has(staffRoleId)) {
    return true;
  }

  return false;
};

module.exports = {
  findUser,
  findRole,
  createLogEmbed,
  sendLog,
  parseTime,
  isModerator,
};
