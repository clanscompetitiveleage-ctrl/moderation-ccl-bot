const { createLogEmbed, sendLog, findUser } = require('../../utils/helpers');

module.exports = {
  name: 'mute',
  moderatorOnly: true,
  execute: async (message, args) => {
    if (args.length === 0) {
      return message.reply('❌ Uso: `,mute <usuario> [razón]`');
    }

    const userIdentifier = args[0];
    const reason = args.slice(1).join(' ') || 'Sin razón';

    try {
      const member = await findUser(message.guild, userIdentifier);
      if (!member) {
        return message.reply(`❌ Usuario no encontrado: ${userIdentifier}`);
      }

      if (member.id === message.author.id) {
        return message.reply('❌ No puedes silenciarte a ti mismo');
      }

      if (member.roles.highest.position >= message.member.roles.highest.position) {
        return message.reply('❌ No puedes silenciar a alguien con un rango igual o superior');
      }

      // Validar que el usuario está en voz
      if (!member.voice.channel) {
        return message.reply('❌ El usuario no está en un canal de voz');
      }

      // Validar permisos del bot
      if (!message.guild.members.me.permissions.has('MuteMembers')) {
        return message.reply('❌ No tengo permisos para silenciar miembros en voz');
      }

      // Si ya está silenciado
      if (member.voice.mute) {
        return message.reply('❌ El usuario ya está silenciado en voz');
      }

      await member.voice.setMute(true, reason);

      const embed = createLogEmbed(
        'VOICE MUTE',
        'Miembro Silenciado en Voz',
        member.user,
        message.author,
        reason
      );

      await message.reply({ embeds: [embed] });
      await sendLog(message.guild, embed);
    } catch (error) {
      console.error('❌ Error en mute:', error);
      message.reply('❌ Hubo un error al procesar el comando').catch(() => {});
    }
  },
};
