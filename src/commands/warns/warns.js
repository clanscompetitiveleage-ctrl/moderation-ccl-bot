const { findUser, isModerator } = require('../../utils/helpers');
const { EmbedBuilder } = require('discord.js');
const { getEscalationSummary, getEscalationAction } = require('../../utils/automod');

module.exports = {
  name: 'warns',
  moderatorOnly: true,
  execute: async (message, args) => {
    if (args.length === 0) {
      return message.reply('❌ Uso: `,warns <usuario>`');
    }

    try {
      // Verificar que base de datos esté inicializada
      if (!global.warnsDatabase) {
        console.error('❌ warnsDatabase no está inicializada');
        return message.reply('❌ Sistema de warns no está disponible. Contacta al admin.');
      }

      const userIdentifier = args[0];
      const member = await findUser(message.guild, userIdentifier);
      if (!member) {
        return message.reply(`❌ Usuario no encontrado: ${userIdentifier}`);
      }

      const warns = await global.warnsDatabase.getWarns(member.id, message.guild.id);
      const maxWarns = 7;

      // Si no tiene warns
      if (warns.length === 0) {
        const embed = new EmbedBuilder()
          .setTitle(`📋 Advertencias de ${member.user.tag}`)
          .setDescription('✅ Este usuario no tiene advertencias')
          .setColor('#00D26A')
          .setThumbnail(member.user.displayAvatarURL({ dynamic: true }))
          .setFooter({ text: `0/${maxWarns} advertencias` })
          .setTimestamp();

        return message.reply({ embeds: [embed] });
      }

      // Si tiene warns, mostrar con paginación
      const warnsPerPage = 5;
      const pages = Math.ceil(warns.length / warnsPerPage);
      const page = Math.max(1, Math.min(pages, parseInt(args[1]) || 1));
      const startIndex = (page - 1) * warnsPerPage;
      const pageWarns = warns.slice(startIndex, startIndex + warnsPerPage);

      const escalationColor = warns.length >= 7 ? '#FF0000' : warns.length >= 5 ? '#FF6B6B' : warns.length >= 3 ? '#FF8C42' : '#FFB900';

      const embed = new EmbedBuilder()
        .setTitle(`📋 Advertencias de ${member.user.tag}`)
        .setColor(escalationColor)
        .setThumbnail(member.user.displayAvatarURL({ dynamic: true }))
        .setDescription(`**${warns.length}/${maxWarns}** advertencias`)
        .setFooter({ text: `Página ${page}/${pages} | Usa ,warns <usuario> <página> para ver más` });

      for (const warn of pageWarns) {
        try {
          // Intentar resolver el nombre del moderador
          let moderatorName = `<@${warn.moderator_id}>`;
          try {
            const modUser = await message.client.users.fetch(warn.moderator_id);
            moderatorName = modUser.tag;
          } catch {
            // Si no lo encuentra, mantener el ID
          }

          const warnText = `**Razón:** ${warn.reason}\n**Moderador:** ${moderatorName}\n**Fecha:** ${warn.date}`;
          embed.addFields({
            name: `Warn #${warns.indexOf(warn) + 1}`,
            value: warnText,
            inline: false,
          });
        } catch (error) {
          console.error(`Error procesando warn ${warn.id}:`, error);
        }
      }

      await message.reply({ embeds: [embed] });
    } catch (error) {
      console.error('❌ Error en warns:', error);
      message.reply('❌ Hubo un error al procesar el comando').catch(() => {});
    }
  },
};
