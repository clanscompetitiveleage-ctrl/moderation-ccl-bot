const { createLogEmbed, sendLog, findUser } = require('../../utils/helpers');
const { ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');

module.exports = {
  name: 'kick',
  moderatorOnly: true,
  execute: async (message, args) => {
    let member;
    let reason = 'Sin razón';

    try {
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
          return message.reply('❌ Uso: `,kick <usuario> [razón]` o responde a un mensaje');
        }
        const userIdentifier = args[0];
        reason = args.slice(1).join(' ') || 'Sin razón';
        member = await findUser(message.guild, userIdentifier);
      }

      if (!member) {
        return message.reply('❌ Usuario no encontrado');
      }

      if (member.id === message.author.id) {
        return message.reply('❌ No puedes expulsarte a ti mismo');
      }

      if (member.roles.highest.position >= message.member.roles.highest.position && message.author.id !== message.guild.ownerId) {
        return message.reply('❌ No puedes expulsar a alguien con un rango igual o superior');
      }

      if (!message.guild.members.me.permissions.has('KickMembers')) {
        return message.reply('❌ No tengo permisos para expulsar miembros');
      }

      // 3️⃣ Create confirmation embed with buttons
      const confirmEmbed = {
        color: 0xFFA500,
        title: '👢 Confirmar Expulsión',
        description: `⚠️ **ACCIÓN CRÍTICA** - ¿Estás seguro de que quieres expulsar a **${member.user.username}**?`,
        fields: [
          { name: '👤 Usuario', value: `${member.toString()} (${member.user.tag})`, inline: true },
          { name: '📝 Razón', value: reason, inline: true },
          { name: '⏰ Tiempo', value: '<t:' + Math.floor(Date.now() / 1000) + ':R>', inline: true }
        ],
        thumbnail: { url: member.user.displayAvatarURL({ dynamic: true }) },
        timestamp: new Date()
      };

      const confirmButtons = new ActionRowBuilder()
        .addComponents(
          new ButtonBuilder()
            .setCustomId(`kick_confirm_${member.id}`)
            .setLabel('✅ Confirmar Expulsión')
            .setStyle(ButtonStyle.Danger),
          new ButtonBuilder()
            .setCustomId(`kick_cancel_${member.id}`)
            .setLabel('❌ Cancelar')
            .setStyle(ButtonStyle.Secondary)
        );

      const confirmMessage = await message.reply({
        embeds: [confirmEmbed],
        components: [confirmButtons]
      });

      // 4️⃣ Handle button interactions
      const filter = (interaction) => 
        (interaction.customId === `kick_confirm_${member.id}` || interaction.customId === `kick_cancel_${member.id}`) &&
        interaction.user.id === message.author.id;

      const collector = confirmMessage.createMessageComponentCollector({ filter, time: 15000 });

      collector.on('collect', async (interaction) => {
        if (interaction.customId === `kick_cancel_${member.id}`) {
          await interaction.update({
            content: '❌ Expulsión cancelada',
            embeds: [],
            components: []
          });
          collector.stop();
          return;
        }

        if (interaction.customId === `kick_confirm_${member.id}`) {
          await interaction.deferUpdate();

          try {
            await member.kick({ reason });

            const embed = createLogEmbed(
              'KICK',
              'Miembro Expulsado',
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
            console.error('❌ Error al procesar kick:', error);
            await confirmMessage.edit({
              content: '❌ Hubo un error al expulsar al usuario',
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
      console.error('❌ Error en kick:', error);
      message.reply('❌ Hubo un error al procesar el comando').catch(() => {});
    }
  },
};
