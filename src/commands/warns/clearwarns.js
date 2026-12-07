const { createLogEmbed, sendLog, findUser, isModerator } = require('../../utils/helpers');
const { ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');

module.exports = {
  name: 'clearwarns',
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

      if (args.length === 0) {
        return message.reply('❌ Uso: `,clearwarns <usuario>`');
      }

      const userIdentifier = args[0];

      const member = await findUser(message.guild, userIdentifier);
      if (!member) {
        return message.reply(`❌ Usuario no encontrado: ${userIdentifier}`);
      }

      const count = await global.warnsDatabase.countWarns(member.id, message.guild.id);
      if (count === 0) {
        return message.reply(`❌ ${member.user.tag} no tiene advertencias para eliminar`);
      }

      // Confirmación con botones
      const confirmEmbed = {
        color: 0xFF0000,
        title: '⚠️ Confirmar Eliminación de Warns',
        description: `¿Estás seguro de que quieres eliminar **TODOS los ${count} warns** de ${member.user.username}?`,
        fields: [
          { name: '👤 Usuario', value: member.toString(), inline: true },
          { name: '⚠️ Warns a eliminar', value: `**${count}**`, inline: true }
        ],
        thumbnail: { url: member.user.displayAvatarURL({ dynamic: true }) },
        timestamp: new Date()
      };

      const confirmButtons = new ActionRowBuilder()
        .addComponents(
          new ButtonBuilder()
            .setCustomId(`clearwarns_confirm_${member.id}`)
            .setLabel('✅ Confirmar')
            .setStyle(ButtonStyle.Danger),
          new ButtonBuilder()
            .setCustomId(`clearwarns_cancel_${member.id}`)
            .setLabel('❌ Cancelar')
            .setStyle(ButtonStyle.Secondary)
        );

      const confirmMessage = await message.reply({
        embeds: [confirmEmbed],
        components: [confirmButtons]
      }).catch(e => console.error('Error:', e));

      const filter = (interaction) =>
        (interaction.customId === `clearwarns_confirm_${member.id}` || interaction.customId === `clearwarns_cancel_${member.id}`) &&
        interaction.user.id === message.author.id;

      const collector = confirmMessage.createMessageComponentCollector({ filter, time: 15000 });

      collector.on('collect', async (interaction) => {
        try {
          if (interaction.customId === `clearwarns_cancel_${member.id}`) {
            await interaction.update({
              content: '❌ Acción cancelada',
              embeds: [],
              components: []
            }).catch(() => {});
            collector.stop();
            return;
          }

          if (interaction.customId === `clearwarns_confirm_${member.id}`) {
            await interaction.deferUpdate().catch(() => {});

            await global.warnsDatabase.clearWarns(member.id, message.guild.id);

            const embed = createLogEmbed(
              'CLEARWARNS',
              '🗑️ Advertencias Eliminadas',
              member.user,
              message.author,
              `Se eliminaron **${count}** advertencia(s)`
            );

            await confirmMessage.edit({
              embeds: [embed],
              components: []
            }).catch(() => {});

            await sendLog(message.guild, embed).catch(() => {});
            console.log(`✅ Se eliminaron ${count} warns a ${member.user.tag} por ${message.author.tag}`);
            
            collector.stop();
          }
        } catch (error) {
          console.error('❌ Error en collector:', error);
        }
      });

      collector.on('end', () => {
        confirmMessage.edit({ components: [] }).catch(() => {});
      });

    } catch (error) {
      console.error('❌ Error en clearwarns:', error);
      message.reply('❌ Hubo un error al procesar el comando').catch(() => {});
    }
  },
};
