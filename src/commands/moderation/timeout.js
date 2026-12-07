const { createLogEmbed, sendLog, findUser, parseTime } = require('../../utils/helpers');

module.exports = {
  name: 'timeout',
  moderatorOnly: true,
  execute: async (message, args) => {
    if (args.length < 2) {
      return message.reply('❌ Uso: `,timeout <usuario> <duración (3d, 1h, 30m)> [razón]`');
    }

    const userIdentifier = args[0];
    const timeStr = args[1];
    const reason = args.slice(2).join(' ') || 'Sin razón';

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

      // Validar permisos del bot
      if (!message.guild.members.me.permissions.has('ModerateMembers')) {
        return message.reply('❌ No tengo permisos para silenciar miembros');
      }

      const duration = parseTime(timeStr);
      if (!duration) {
        return message.reply('❌ Duración inválida. Usa: 3d, 1h, 30m');
      }

      await member.timeout(duration, reason);

      const embed = createLogEmbed(
        'TIMEOUT',
        'Miembro Silenciado',
        member.user,
        message.author,
        reason,
        timeStr
      );

      await message.reply({ embeds: [embed] });
      await sendLog(message.guild, embed);
    } catch (error) {
      console.error('❌ Error en timeout:', error);
      message.reply('❌ Hubo un error al procesar el comando').catch(() => {});
    }
  },
};
