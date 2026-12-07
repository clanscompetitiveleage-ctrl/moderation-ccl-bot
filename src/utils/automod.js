const { EmbedBuilder, ChannelType } = require('discord.js');

/**
 * Automod Escalation System
 * 
 * Warn Escalation:
 * - Warn 1: Advertencia
 * - Warn 2: Advertencia
 * - Warn 3: Aislamiento 24 horas (timeout)
 * - Warn 4: Advertencia
 * - Warn 5: Aislamiento 7 días (timeout)
 * - Warn 6: Advertencia
 * - Warn 7: Kick
 */

const ESCALATION_ACTIONS = {
  1: { action: 'warning', label: '⚠️ Advertencia' },
  2: { action: 'warning', label: '⚠️ Advertencia' },
  3: { action: 'timeout_24h', label: '🔒 Aislamiento 24 horas', duration: 86400000 }, // 24h in ms
  4: { action: 'warning', label: '⚠️ Advertencia' },
  5: { action: 'timeout_7d', label: '🔒 Aislamiento 7 días', duration: 604800000 }, // 7d in ms
  6: { action: 'warning', label: '⚠️ Advertencia' },
  7: { action: 'kick', label: '🚪 Expulsión' }
};

/**
 * Get escalation action based on warn count
 * @param {number} warnCount - Total warns for the user
 * @returns {Object} Action object with action type and label
 */
const getEscalationAction = (warnCount) => {
  return ESCALATION_ACTIONS[warnCount] || { action: 'none', label: '📊 Sin acción' };
};

/**
 * Execute escalation action for a user
 * @param {GuildMember} member - Discord guild member
 * @param {number} warnCount - Total warns count
 * @param {Object} options - Additional options { reason, moderator, logChannel }
 * @returns {Promise<Object>} Result object { success, action, message }
 */
const executeEscalation = async (member, warnCount, options = {}) => {
  const { reason = 'Alcanzó límite de advertencias', moderator, logChannel, client } = options;
  
  try {
    const escalation = getEscalationAction(warnCount);
    
    if (escalation.action === 'none') {
      return {
        success: true,
        action: 'none',
        message: 'Sin acción de escalación'
      };
    }

    let result;

    switch (escalation.action) {
      case 'warning':
        result = await handleWarning(member, warnCount, reason, moderator, logChannel);
        break;

      case 'timeout_24h':
      case 'timeout_7d':
        result = await handleTimeout(member, escalation.duration, warnCount, reason, moderator, logChannel);
        break;

      case 'kick':
        result = await handleKick(member, warnCount, reason, moderator, logChannel);
        break;

      default:
        result = {
          success: false,
          action: escalation.action,
          message: 'Acción desconocida'
        };
    }

    return result;

  } catch (error) {
    console.error('❌ Error executing escalation:', error);
    return {
      success: false,
      action: 'error',
      message: error.message
    };
  }
};

/**
 * Handle warning action (just send notification)
 */
const handleWarning = async (member, warnCount, reason, moderator, logChannel) => {
  try {
    const escalation = getEscalationAction(warnCount);
    
    // Send DM to user
    try {
      await member.send({
        embeds: [{
          title: '⚠️ Advertencia',
          description: `Has recibido una advertencia en **${member.guild.name}**`,
          color: 0xFFB900,
          fields: [
            { name: '📊 Advertencias', value: `${warnCount}/7`, inline: true },
            { name: '📋 Razón', value: reason, inline: false },
            { name: '⚠️ Próximas acciones', value: 'Warn 3: Timeout 24h\nWarn 5: Timeout 7 días\nWarn 7: Kick', inline: false }
          ],
          timestamp: new Date()
        }]
      });
    } catch (e) {
      console.log(`⚠️ No se pudo enviar DM a ${member.user.username}`);
    }

    // Log to channel
    if (logChannel) {
      const embed = new EmbedBuilder()
        .setColor('#2F3136')
        .setDescription(`<:emoji:1553786499064012901> **ADVERTENCIA**`)
        .addFields({
          name: '\u200B',
          value: `**Usuario:** ${member.user.toString()} (\`${member.user.tag}\`)\n` +
                `**ID:** \`${member.id}\`\n` +
                `**Advertencias:** \`${warnCount}/7\`\n` +
                `**Acción:** ${escalation.label}\n` +
                `**Razón:** ${reason}\n` +
                `**Moderador:** \`${moderator?.tag || 'Sistema'}\`\n` +
                `**Timestamp:** <t:${Math.floor(Date.now() / 1000)}:R>`,
          inline: false
        })
        .setFooter({ text: 'MODERATION SYSTEM • DUELS CLANS' })
        .setTimestamp();

      try {
        await logChannel.send({ embeds: [embed] });
      } catch (e) {
        console.error('❌ Error logging warning to channel:', e.message);
      }
    }

    return {
      success: true,
      action: 'warning',
      message: `✅ Advertencia enviada (${warnCount}/7)`
    };

  } catch (error) {
    console.error('❌ Error handling warning:', error);
    throw error;
  }
};

/**
 * Handle timeout action (24h or 7d)
 */
const handleTimeout = async (member, duration, warnCount, reason, moderator, logChannel) => {
  try {
    const escalation = getEscalationAction(warnCount);
    const durationHours = Math.floor(duration / 3600000);

    // Apply timeout
    await member.timeout(duration, `${reason} (Warn ${warnCount}/7)`);

    // Send DM to user
    try {
      await member.send({
        embeds: [{
          title: `🔒 Aislamiento por ${durationHours} horas`,
          description: `Has sido aislado en **${member.guild.name}** por ${durationHours} horas`,
          color: 0xFF6B6B,
          fields: [
            { name: '⏱️ Duración', value: `${durationHours} hora(s)`, inline: true },
            { name: '📊 Advertencias', value: `${warnCount}/7`, inline: true },
            { name: '📋 Razón', value: reason, inline: false },
            { name: '📌 Nota', value: 'Durante este tiempo no podrás enviar mensajes, reacciones o voces', inline: false }
          ],
          timestamp: new Date()
        }]
      });
    } catch (e) {
      console.log(`⚠️ No se pudo enviar DM a ${member.user.username}`);
    }

    // Log to channel
    if (logChannel) {
      const embed = new EmbedBuilder()
        .setColor('#2F3136')
        .setDescription(`<:emoji:1553786263369416805> **AISLAMIENTO - ${durationHours} HORAS**`)
        .addFields({
          name: '\u200B',
          value: `**Usuario:** ${member.user.toString()} (\`${member.user.tag}\`)\n` +
                `**ID:** \`${member.id}\`\n` +
                `**Duración:** \`${durationHours} hora(s)\`\n` +
                `**Advertencias:** \`${warnCount}/7\`\n` +
                `**Razón:** ${reason}\n` +
                `**Moderador:** \`${moderator?.tag || 'Sistema'}\`\n` +
                `**Timestamp:** <t:${Math.floor(Date.now() / 1000)}:R>`,
          inline: false
        })
        .setFooter({ text: 'MODERATION SYSTEM • DUELS CLANS' })
        .setTimestamp();

      try {
        await logChannel.send({ embeds: [embed] });
      } catch (e) {
        console.error('❌ Error logging timeout to channel:', e.message);
      }
    }

    return {
      success: true,
      action: 'timeout',
      message: `✅ Timeout aplicado por ${durationHours} horas (${warnCount}/7)`
    };

  } catch (error) {
    console.error('❌ Error handling timeout:', error);
    throw error;
  }
};

/**
 * Handle kick action
 */
const handleKick = async (member, warnCount, reason, moderator, logChannel) => {
  try {
    const escalation = getEscalationAction(warnCount);

    // Send DM before kicking
    try {
      await member.send({
        embeds: [{
          title: '🚪 Has sido expulsado del servidor',
          description: `Has alcanzado el límite de advertencias en **${member.guild.name}**`,
          color: 0xFF0000,
          fields: [
            { name: '📊 Advertencias', value: `${warnCount}/7`, inline: true },
            { name: '📋 Razón', value: reason, inline: false },
            { name: '📌 Nota', value: 'Puedes intentar unirte de nuevo cuando hayas mejorado tu comportamiento', inline: false }
          ],
          timestamp: new Date()
        }]
      });
    } catch (e) {
      console.log(`⚠️ No se pudo enviar DM a ${member.user.username} antes del kick`);
    }

    // Kick the member
    await member.kick(`${reason} (Warn ${warnCount}/7 - ESCALACIÓN AUTOMÁTICA)`);

    // Log to channel
    if (logChannel) {
      const embed = new EmbedBuilder()
        .setColor('#2F3136')
        .setDescription(`<:emoji:1553786201948029008> **EXPULSIÓN - LÍMITE DE ADVERTENCIAS**`)
        .addFields({
          name: '\u200B',
          value: `**Usuario:** ${member.user.toString()} (\`${member.user.tag}\`)\n` +
                `**ID:** \`${member.id}\`\n` +
                `**Advertencias:** \`${warnCount}/7\`\n` +
                `**Acción:** ${escalation.label}\n` +
                `**Razón:** ${reason}\n` +
                `**Moderador:** \`${moderator?.tag || 'Sistema'}\`\n` +
                `**Timestamp:** <t:${Math.floor(Date.now() / 1000)}:R>`,
          inline: false
        })
        .setFooter({ text: 'MODERATION SYSTEM • DUELS CLANS' })
        .setTimestamp();

      try {
        await logChannel.send({ embeds: [embed] });
      } catch (e) {
        console.error('❌ Error logging kick to channel:', e.message);
      }
    }

    return {
      success: true,
      action: 'kick',
      message: `✅ Usuario expulsado (${warnCount}/7 - LÍMITE ALCANZADO)`
    };

  } catch (error) {
    console.error('❌ Error handling kick:', error);
    throw error;
  }
};

/**
 * Get escalation summary for a user
 * @param {number} warnCount - Total warns count
 * @returns {string} Formatted escalation summary
 */
const getEscalationSummary = (warnCount) => {
  const lines = [
    '📊 **Escalación de Advertencias:**',
    '━━━━━━━━━━━━━━━━━━━━━━━━━━━',
    '1️⃣ Warn 1: ⚠️ Advertencia',
    '2️⃣ Warn 2: ⚠️ Advertencia',
    '3️⃣ Warn 3: 🔒 Aislamiento 24h',
    '4️⃣ Warn 4: ⚠️ Advertencia',
    '5️⃣ Warn 5: 🔒 Aislamiento 7 días',
    '6️⃣ Warn 6: ⚠️ Advertencia',
    '7️⃣ Warn 7: 🚪 Expulsión',
    '━━━━━━━━━━━━━━━━━━━━━━━━━━━'
  ];

  if (warnCount > 0) {
    const escalation = getEscalationAction(warnCount);
    lines.push(`**Tu estatus:** ${escalation.label} (${warnCount}/7)`);
  }

  return lines.join('\n');
};

module.exports = {
  ESCALATION_ACTIONS,
  getEscalationAction,
  executeEscalation,
  getEscalationSummary
};
