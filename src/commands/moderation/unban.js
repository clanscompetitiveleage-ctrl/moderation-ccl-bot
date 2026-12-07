const { createLogEmbed, sendLog } = require('../../utils/helpers');

module.exports = {
  name: 'unban',
  moderatorOnly: true,
  execute: async (message, args) => {
    if (args.length === 0) {
      return message.reply('❌ Uso: `,unban <userId>`');
    }

    const userId = args[0];
    const reason = args.slice(1).join(' ') || 'Sin razón';

    try {
      // Validar que el bot tiene permisos
      if (!message.guild.members.me.permissions.has('BanMembers')) {
        return message.reply('❌ No tengo permisos para desbanear usuarios');
      }

      const bans = await message.guild.bans.fetch();
      const bannedUser = bans.find(ban => ban.user.id === userId);

      if (!bannedUser) {
        return message.reply('❌ Este usuario no está baneado');
      }

      await message.guild.bans.remove(userId, reason);

      const embed = createLogEmbed(
        'UNBAN',
        'Miembro Desbaneado',
        bannedUser.user,
        message.author,
        reason
      );

      await message.reply({ embeds: [embed] });
      await sendLog(message.guild, embed);
    } catch (error) {
      console.error('❌ Error en unban:', error);
      message.reply('❌ Hubo un error al procesar el comando').catch(() => {});
    }
  },
};
