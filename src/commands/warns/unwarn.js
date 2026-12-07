const { createLogEmbed, sendLog, findUser, isModerator } = require('../../utils/helpers');

module.exports = {
  name: 'unwarn',
  moderatorOnly: true,
  execute: async (message, args) => {
    try {
      // Validar que base de datos esté inicializada
      if (!global.warnsDatabase) {
        console.error('❌ warnsDatabase no está inicializada');
        return await message.reply('❌ Sistema de warns no está disponible. Contacta al admin.').catch(() => {});
      }

      // Validar permisos
      if (!isModerator(message.member)) {
        return await message.reply('❌ Solo moderadores pueden usar este comando').catch(() => {});
      }

      if (args.length < 2) {
        return message.reply('❌ Uso: `,unwarn <usuario> <número de warn>`');
      }

      const userIdentifier = args[0];
      const warnNumber = parseInt(args[1]);

      if (isNaN(warnNumber) || warnNumber < 1) {
        return message.reply('❌ Número de warn inválido');
      }

      const member = await findUser(message.guild, userIdentifier);
      if (!member) {
        return message.reply(`❌ Usuario no encontrado: ${userIdentifier}`);
      }

      const warns = await global.warnsDatabase.getWarns(member.id, message.guild.id);
      if (warns.length === 0) {
        return message.reply(`❌ ${member.user.tag} no tiene advertencias`);
      }

      if (warnNumber > warns.length) {
        return message.reply(`❌ El usuario solo tiene ${warns.length} advertencia(s)`);
      }

      const warnToRemove = warns[warnNumber - 1];
      const removedReason = warnToRemove.reason;
      await global.warnsDatabase.removeWarn(warnToRemove.id);
      
      const remainingWarns = await global.warnsDatabase.countWarns(member.id, message.guild.id);

      const embed = createLogEmbed(
        'UNWARN',
        '🗑️ Advertencia Removida',
        member.user,
        message.author,
        `Warn #${warnNumber}: "${removedReason}"\n**Warns restantes:** ${remainingWarns}`
      );

      await message.reply({ embeds: [embed] });
      await sendLog(message.guild, embed);
      
      console.log(`✅ Warn #${warnNumber} removido a ${member.user.tag} por ${message.author.tag}`);
    } catch (error) {
      console.error('❌ Error en unwarn:', error);
      message.reply('❌ Hubo un error al procesar el comando').catch(() => {});
    }
  },
};
