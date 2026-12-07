/**
 * Auto-clean management command
 * View and manage auto-clean channels
 */

const { addAutoCleanChannel, removeAutoCleanChannel, getAutoCleanChannels } = require('../../utils/autoclean');
const { createLogEmbed, sendLog } = require('../../utils/helpers');

module.exports = {
  name: 'autoclean',
  moderatorOnly: true,
  execute: async (message, args) => {
    if (args.length === 0) {
      // Show current auto-clean channels
      const channels = getAutoCleanChannels();
      const channelList = channels.length > 0 
        ? channels.map(id => `<#${id}>`).join(', ')
        : 'No hay canales en auto-limpieza';

      return message.reply(
        `📋 **Canales con Auto-limpieza:**\n${channelList}\n\n` +
        `**Comandos disponibles:**\n` +
        `,autoclean add <channel> - Agregar canal\n` +
        `,autoclean remove <channel> - Remover canal`
      );
    }

    const subcommand = args[0].toLowerCase();
    const channelArg = args[1];

    if (subcommand === 'add') {
      if (!channelArg) {
        return message.reply('❌ Uso: `,autoclean add <#channel>` o `,autoclean add <channel_id>`');
      }

      // Parsear el canal
      let channelId = channelArg.replace(/[<#>]/g, '');
      if (!channelId.match(/^\d+$/)) {
        return message.reply('❌ ID de canal inválido');
      }

      try {
        // Verificar que el canal existe
        const channel = await message.guild.channels.fetch(channelId);
        if (!channel) {
          return message.reply('❌ Canal no encontrado');
        }

        addAutoCleanChannel(channelId);

        const embed = createLogEmbed(
          'AUTOCLEAN',
          'Canal de Auto-limpieza Agregado',
          message.author,
          null,
          `Canal: <#${channelId}>`
        );

        await message.reply({ embeds: [embed] });
        await sendLog(message.guild, embed);
      } catch (error) {
        console.error('❌ Error en autoclean add:', error);
        message.reply('❌ Error al agregar canal').catch(() => {});
      }
    } else if (subcommand === 'remove') {
      if (!channelArg) {
        return message.reply('❌ Uso: `,autoclean remove <#channel>` o `,autoclean remove <channel_id>`');
      }

      let channelId = channelArg.replace(/[<#>]/g, '');
      if (!channelId.match(/^\d+$/)) {
        return message.reply('❌ ID de canal inválido');
      }

      try {
        removeAutoCleanChannel(channelId);

        const embed = createLogEmbed(
          'AUTOCLEAN',
          'Canal de Auto-limpieza Removido',
          message.author,
          null,
          `Canal: <#${channelId}>`
        );

        await message.reply({ embeds: [embed] });
        await sendLog(message.guild, embed);
      } catch (error) {
        console.error('❌ Error en autoclean remove:', error);
        message.reply('❌ Error al remover canal').catch(() => {});
      }
    } else {
      return message.reply('❌ Subcomando no válido. Usa `add` o `remove`');
    }
  },
};
