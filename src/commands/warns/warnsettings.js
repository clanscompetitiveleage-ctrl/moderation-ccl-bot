const { EmbedBuilder } = require('discord.js');
const { isModerator } = require('../../utils/helpers');

module.exports = {
  name: 'warnsettings',
  moderatorOnly: true,
  execute: async (message, args) => {
    try {
      const autoKickWarns = parseInt(process.env.AUTO_KICK_WARNS) ?? 3;

      const embed = new EmbedBuilder()
        .setTitle('⚙️ Configuración del Sistema de Advertencias')
        .setColor('#1D9BF0')
        .setThumbnail(message.guild.iconURL({ dynamic: true }))
        .setTimestamp()
        .addFields(
          {
            name: '📊 Configuración Global',
            value: `**Auto-Kick en:** ${autoKickWarns} advertencias\n**Estado:** ${autoKickWarns > 0 ? '✅ Activo' : '❌ Desactivo'}`,
            inline: false,
          },
          {
            name: '📋 Información',
            value: 'Cuando un usuario alcanza el número máximo de advertencias, es expulsado automáticamente del servidor.',
            inline: false,
          },
          {
            name: '🔨 Comandos de Moderación',
            value: '`,warn <usuario> [razón]` - Advertir a un usuario\n' +
                  '`,unwarn <usuario> <número>` - Remover un warn específico\n' +
                  '`,warns <usuario>` - Ver todas las advertencias de un usuario\n' +
                  '`,clearwarns <usuario>` - Eliminar TODOS los warns\n' +
                  '`,warnsettings` - Ver esta configuración',
            inline: false,
          },
          {
            name: '⚙️ Cambiar Configuración',
            value: `Para cambiar el número de auto-kick (actualmente **${autoKickWarns}**):\n1. Edita la variable \`AUTO_KICK_WARNS\` en tu \`.env\`\n2. Redeploy el bot en Railway\n\n*Contacta al desarrollador si necesitas ayuda*`,
            inline: false,
          }
        );

      await message.reply({ embeds: [embed] });
    } catch (error) {
      console.error('❌ Error en warnsettings:', error);
      message.reply('❌ Hubo un error al procesar el comando').catch(() => {});
    }
  },
};
