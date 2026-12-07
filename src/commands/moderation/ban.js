const { createLogEmbed, sendLog, findUser } = require('../../utils/helpers');
const { ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');

module.exports = {
  name: 'ban',
  moderatorOnly: true,
  execute: async (message, args) => {
    let member;
    let reason = 'Sin razón';

    // 1️⃣ Check if command is a reply to a message
    if (message.reference) {
      try {
        const repliedTo = await message.channel.messages.fetch(message.reference.messageId);
        member = repliedTo.member || repliedTo.author;
        reason = args.join(' ') || 'Sin razón';
      } catch (error) {
        return message.reply('❌ No pude obtener el mensaje al que respondiste');
      }
    }
    // 2️⃣ Or use argument as user identifier
    else {
      if (args.length === 0) {
        return message.reply('❌ Uso: `,ban <usuario> [razón]` o responde a un mensaje');
      }
      const userIdentifier = args[0];
      reason = args.slice(1).join(' ') || 'Sin razón';
      member = await findUser(message.guild, userIdentifier);
    }

    if (!member) {
      return message.reply('❌ Usuario no encontrado');
    }

    if (member.id === message.author.id) {
      return message.reply('❌ No puedes banearte a ti mismo');
    }

    if (member.roles.highest.position >= message.member.roles.highest.position) {
      return message.reply('❌ No puedes banear a alguien con un rango igual o superior');
    }

    if (!message.guild.members.me.permissions.has('BanMembers')) {
      return message.reply('❌ No tengo permisos para banear miembros');
    }

    try {
      // 3️⃣ Create confirmation embed with buttons
      const confirmEmbed = {
        color: 0xFF0000,
        title: '🔨 Confirmar Ban',
        description: `⚠️ **ACCIÓN CRÍTICA** - ¿Estás seguro de que quieres banear a **${member.user.username}**?`,
        fields: [
          { name: '👤 Usuario', value: `<@${member.id}>`, inline: true },
          { name: '📝 Razón', value: reason, inline: true },
          { name: '⏰ Tiempo', value: '<t:' + Math.floor(Date.now() / 1000) + ':R>', inline: true }
        ],
        timestamp: new Date()
      };

      const confirmButtons = new ActionRowBuilder()
        .addComponents(
          new ButtonBuilder()
            .setCustomId(`ban_confirm_${member.id}`)
            .setLabel('✅ Confirmar Ban')
            .setStyle(ButtonStyle.Danger),
          new ButtonBuilder()
            .setCustomId(`ban_cancel_${member.id}`)
            .setLabel('❌ Cancelar')
            .setStyle(ButtonStyle.Secondary)
        );

      const confirmMessage = await message.reply({
        embeds: [confirmEmbed],
        components: [confirmButtons]
      });

      // 4️⃣ Handle button interactions
      const filter = (interaction) => 
        (interaction.customId === `ban_confirm_${member.id}` || interaction.customId === `ban_cancel_${member.id}`) &&
        interaction.user.id === message.author.id;

      const collector = confirmMessage.createMessageComponentCollector({ filter, time: 15000 });

      collector.on('collect', async (interaction) => {
        if (interaction.customId === `ban_cancel_${member.id}`) {
          await interaction.update({
            content: '❌ Ban cancelado',
            embeds: [],
            components: []
          });
          collector.stop();
          return;
        }

        if (interaction.customId === `ban_confirm_${member.id}`) {
          await interaction.deferUpdate();

          try {
            await member.ban({ reason });

            const embed = createLogEmbed(
              'BAN',
              'Miembro Baneado',
              member.user,
              message.author,
              reason
            );

            await confirmMessage.edit({
              embeds: [embed],
              components: []
            });
            await sendLog(message.guild, embed);

            collector.stop();
          } catch (error) {
            console.error('❌ Error al procesar ban:', error);
            await confirmMessage.edit({
              content: '❌ Hubo un error al banear al usuario',
              embeds: [],
              components: []
            });
          }
        }
      });

      collector.on('end', () => {
        confirmMessage.edit({ components: [] }).catch(() => {});
      });

    } catch (error) {
      console.error('❌ Error en ban:', error);
      message.reply('❌ Hubo un error al procesar el comando').catch(() => {});
    }
  },
};
