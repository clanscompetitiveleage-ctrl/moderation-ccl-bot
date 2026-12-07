const { createLogEmbed, sendLog, findUser } = require('../../utils/helpers');

module.exports = {
  name: 'unmute',
  moderatorOnly: true,
  execute: async (message, args) => {
    if (args.length === 0) {
      return message.reply('❌ Uso: `,unmute <usuario> [razón]`');
    }

    const userIdentifier = args[0];
    const reason = args.slice(1).join(' ') || 'Sin razón';

    try {
      const member = await findUser(message.guild, userIdentifier);
      if (!member) {
        return message.reply(`❌ Usuario no encontrado: ${userIdentifier}`);
      }

      // Validar que el usuario está en voz
      if (!member.voice.channel) {
        return message.reply('❌ El usuario no está en un canal de voz');
      }

      // Validar permisos del bot
      if (!message.guild.members.me.permissions.has('MuteMembers')) {
        return message.reply('❌ No tengo permisos para dessilenciar miembros en voz');
      }

      // Si no está silenciado
      if (!member.voice.mute) {
        return message.reply('❌ El usuario no está silenciado en voz');
      }

      await member.voice.setMute(false, reason);

      const embed = createLogEmbed(
        'VOICE UNMUTE',
        'Miembro Dessilenciado en Voz',
        member.user,
        message.author,
        reason
      );

      await message.reply({ embeds: [embed] });
      await sendLog(message.guild, embed);
    } catch (error) {
      console.error('❌ Error en unmute:', error);
      message.reply('❌ Hubo un error al procesar el comando').catch(() => {});
    }
  },
};
