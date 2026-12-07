const { isModerator } = require('../../utils/helpers');
const { EmbedBuilder } = require('discord.js');

module.exports = {
  name: 'warntest',
  moderatorOnly: true,
  execute: async (message, args) => {
    try {
      // Only allow admins/owner
      if (!message.member.permissions.has('Administrator') && message.author.id !== message.guild.ownerId) {
        return message.reply('❌ Solo administradores pueden usar este comando');
      }

      const db = global.warnsDatabase;
      if (!db) {
        return message.reply('❌ Base de datos de warns no está inicializada');
      }

      const stats = await db.getStatistics();

      const embed = new EmbedBuilder()
        .setTitle('🔍 Diagnóstico del Sistema de Warns')
        .setColor(stats.status === 'ok' ? '#00D26A' : '#FF0000')
        .setTimestamp();

      if (stats.status === 'error') {
        embed.setDescription(`❌ Error: ${stats.message}`);
      } else {
        const dbType = stats.database || 'SQLite';
        const isPersistent = dbType === 'MongoDB';
        
        embed.addFields(
          {
            name: '📊 Estadísticas',
            value: `**Total Warns:** ${stats.total_warns}\n**Usuarios únicos:** ${stats.total_users}`,
            inline: true
          },
          {
            name: '💾 Base de Datos',
            value: `**Tipo:** ${dbType}\n${stats.db_path ? `**Ubicación:** \`${stats.db_path}\`` : `**Colección:** ${stats.collection || 'warnings'}`}`,
            inline: true
          },
          {
            name: '✅ Estado',
            value: isPersistent 
              ? '✅ MongoDB (datos persistentes entre redeploys)' 
              : '⚠️ SQLite (datos se pierden en redeploys sin volumen)',
            inline: false
          },
          {
            name: 'ℹ️ Info',
            value: isPersistent
              ? `Usando MongoDB Atlas - Los warns están seguros ✅`
              : `Usando SQLite local - Configura volumen en Railway o usa MongoDB`,
            inline: false
          }
        );
      }

      await message.reply({ embeds: [embed] });
    } catch (error) {
      console.error('❌ Error en warntest:', error);
      message.reply('❌ Hubo un error al procesar el comando').catch(() => {});
    }
  },
};
