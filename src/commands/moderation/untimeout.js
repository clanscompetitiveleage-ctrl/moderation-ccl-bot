const { createLogEmbed, sendLog, findUser } = require('../../utils/helpers');

module.exports = {
  name: 'untimeout',
  moderatorOnly: true,
  execute: async (message, args) => {
    if (args.length === 0) {
      return message.reply('❌ Uso: `,untimeout <usuario> [razón]`');
    }

    const userIdentifier = args[0];
    const reason = args.slice(1).join(' ') || 'Sin razón';

    try {
      const member = await findUser(message.guild, userIdentifier);
      if (!member) {
        return message.reply(`❌ Usuario no encontrado: ${userIdentifier}`);
      }

      if (!member.isCommunicationDisabled()) {
        return message.reply('❌ Este usuario no está silenciado');
      }

      await member.timeout(null);

      const embed = createLogEmbed(
        'UNTIMEOUT',
        'Silencio Removido',
        member.user,
        message.author,
        reason
      );

      await message.reply({ embeds: [embed] });
      await sendLog(message.guild, embed);
    } catch (error) {
      console.error('❌ Error en untimeout:', error);
      message.reply('❌ Hubo un error al procesar el comando').catch(() => {});
    }
  },
};
