const { createLogEmbed, sendLog, findUser } = require('../../utils/helpers');

module.exports = {
  name: 'undeafen',
  moderatorOnly: true,
  execute: async (message, args) => {
    if (args.length === 0) {
      return message.reply('❌ Uso: `,undeafen <usuario> [razón]`');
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
      if (!message.guild.members.me.permissions.has('DeafenMembers')) {
        return message.reply('❌ No tengo permisos para des-ensordecimiento miembros');
      }

      // Si no está ensordecido
      if (!member.voice.deaf) {
        return message.reply('❌ El usuario no está ensordecido');
      }

      await member.voice.setDeaf(false, reason);

      const embed = createLogEmbed(
        'VOICE UNDEAFEN',
        'Miembro Des-ensordecido en Voz',
        member.user,
        message.author,
        reason
      );

      await message.reply({ embeds: [embed] });
      await sendLog(message.guild, embed);
    } catch (error) {
      console.error('❌ Error en undeafen:', error);
      message.reply('❌ Hubo un error al procesar el comando').catch(() => {});
    }
  },
};
