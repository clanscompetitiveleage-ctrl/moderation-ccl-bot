const { createLogEmbed, sendLog } = require('../../utils/helpers');

module.exports = {
  name: 'lockset',
  moderatorOnly: true,
  execute: async (message, args) => {
    if (args.length < 2) {
      return message.reply(
        '❌ Uso: `,lockset <@rol o roleId> <allow|deny>` - Configura permisos en el canal bloqueado'
      );
    }

    const channel = message.channel;
    const roleInput = args[0];
    const action = args[1].toLowerCase();

    if (!channel.isTextBased()) {
      return message.reply('❌ Este comando solo funciona en canales de texto');
    }

    if (!message.guild.members.me.permissions.has('ManageChannels')) {
      return message.reply('❌ No tengo permisos para gestionar canales');
    }

    if (!['allow', 'deny'].includes(action)) {
      return message.reply('❌ Usa: allow o deny');
    }

    try {
      // Parsear rol
      let role = null;

      if (roleInput.startsWith('<@&')) {
        // Es mención de rol
        const roleId = roleInput.replace(/[<@&>]/g, '');
        role = message.guild.roles.cache.get(roleId);
      } else if (/^\d+$/.test(roleInput)) {
        // Es ID
        role = message.guild.roles.cache.get(roleInput);
      } else {
        // Búsqueda por nombre
        role = message.guild.roles.cache.find(r => r.name.toLowerCase() === roleInput.toLowerCase());
      }

      if (!role) {
        return message.reply(`❌ Rol no encontrado: ${roleInput}`);
      }

      if (action === 'allow') {
        // Permitir enviar mensajes
        await channel.permissionOverwrites.edit(role, {
          SendMessages: true,
        });
        const embed = createLogEmbed(
          'LOCKSET',
          'Permisos de Canal Configurados',
          message.author,
          null,
          `Rol ${role.toString()} puede escribir`
        );
        await message.reply({ embeds: [embed] });
        await sendLog(message.guild, embed);
      } else {
        // Denegar enviar mensajes
        await channel.permissionOverwrites.edit(role, {
          SendMessages: false,
        });
        const embed = createLogEmbed(
          'LOCKSET',
          'Permisos de Canal Configurados',
          message.author,
          null,
          `Rol ${role.toString()} NO puede escribir`
        );
        await message.reply({ embeds: [embed] });
        await sendLog(message.guild, embed);
      }
    } catch (error) {
      console.error('❌ Error en lockset:', error);
      message.reply('❌ Hubo un error al procesar el comando').catch(() => {});
    }
  },
};
