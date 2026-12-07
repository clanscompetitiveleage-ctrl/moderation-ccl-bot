const { createLogEmbed, sendLog, findUser, isModerator } = require('../../utils/helpers');
const { ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { executeEscalation, getEscalationSummary } = require('../../utils/automod');

module.exports = {
  name: 'warn',
  moderatorOnly: true,
  execute: async (message, args) => {
    let member;
    let reason = 'Sin razón';

    try {
      // Validar que base de datos esté inicializada
      if (!global.warnsDatabase) {
        console.error('❌ warnsDatabase no está inicializada');
        return await message.reply('❌ Sistema de warns no está disponible. Contacta al admin.').catch(e => console.error('Error:', e));
      }

      // Validar permisos del autor
      if (!isModerator(message.member)) {
        return await message.reply('❌ Solo moderadores pueden usar este comando').catch(e => console.error('Error:', e));
      }

      // 1️⃣ Check if command is a reply to a message
      if (message.reference) {
        try {
          const repliedTo = await message.channel.messages.fetch(message.reference.messageId);
          member = repliedTo.member || repliedTo.author;
          reason = args.join(' ') || 'Sin razón';
          console.log(`✅ Procesando warn por respuesta a: ${member.user.username}`);
        } catch (error) {
          console.error('❌ Error al obtener mensaje:', error);
          return await message.reply('❌ No pude obtener el mensaje al que respondiste').catch(e => console.error('Error al responder:', e));
        }
      }
      // 2️⃣ Or use argument as user identifier
      else {
        if (args.length === 0) {
          console.log('⚠️ Comando warn ejecutado sin argumentos');
          return await message.reply('❌ Uso: `,warn <usuario> [razón]` o responde a un mensaje').catch(e => console.error('Error al responder:', e));
        }
        const userIdentifier = args[0];
        reason = args.slice(1).join(' ') || 'Sin razón';
        console.log(`🔍 Buscando usuario: ${userIdentifier}`);
        member = await findUser(message.guild, userIdentifier);
      }

      if (!member) {
        console.log('❌ Usuario no encontrado');
        return await message.reply('❌ Usuario no encontrado').catch(e => console.error('Error al responder:', e));
      }

      if (member.user.bot) {
        console.log('❌ No se puede advertir a bots');
        return await message.reply('❌ No puedo advertir a bots').catch(e => console.error('Error al responder:', e));
      }

      if (member.id === message.author.id) {
        console.log('❌ Usuario intentó advertirse a sí mismo');
        return await message.reply('❌ No puedes darte warns a ti mismo').catch(e => console.error('Error al responder:', e));
      }

      // Verificar jerarquía de roles
      if (member.roles.highest.position >= message.member.roles.highest.position && message.author.id !== message.guild.ownerId) {
        return await message.reply('❌ No puedes advertir a alguien con un rol igual o superior').catch(e => console.error('Error:', e));
      }

      const autoKickWarns = parseInt(process.env.AUTO_KICK_WARNS) ?? 7; // Changed to 7 (max escalation)
      const currentWarns = await global.warnsDatabase.countWarns(member.id, message.guild.id);
      const nextWarnCount = currentWarns + 1;
      
      // Get escalation info
      const { getEscalationAction } = require('../../utils/automod');
      const nextEscalation = getEscalationAction(nextWarnCount);

      // 3️⃣ Create confirmation embed with buttons
      const confirmEmbed = {
        color: nextWarnCount >= 7 ? 0xFF0000 : nextWarnCount === 3 || nextWarnCount === 5 ? 0xFF6B6B : 0xFFAA00,
        title: '⚠️ Confirmar Advertencia',
        description: `¿Estás seguro de que quieres advertir a **${member.user.username}**?`,
        fields: [
          { name: '👤 Usuario', value: `${member.toString()} (${member.user.tag})`, inline: true },
          { name: '⚠️ Warns', value: `${currentWarns} → ${nextWarnCount}/7`, inline: true },
          { name: '🎯 Próxima Acción', value: nextEscalation.label, inline: false },
          { name: '📝 Razón', value: reason || 'Sin razón', inline: false },
          { name: '⏰ Tiempo', value: `<t:${Math.floor(Date.now() / 1000)}:R>`, inline: true },
          ...(nextWarnCount === 7 ? [{ name: '🚨 ALERTA CRÍTICA', value: '**Este warn causará EXPULSIÓN**', inline: false }] : []),
          ...(nextWarnCount === 3 || nextWarnCount === 5 ? [{ name: '⚠️ TIMEOUT', value: `**Se aplicará aislamiento**`, inline: false }] : [])
        ],
        thumbnail: { url: member.user.displayAvatarURL({ dynamic: true }) },
        timestamp: new Date()
      };

      const confirmButtons = new ActionRowBuilder()
        .addComponents(
          new ButtonBuilder()
            .setCustomId(`warn_confirm_${member.id}`)
            .setLabel('✅ Confirmar')
            .setStyle(ButtonStyle.Success),
          new ButtonBuilder()
            .setCustomId(`warn_cancel_${member.id}`)
            .setLabel('❌ Cancelar')
            .setStyle(ButtonStyle.Danger)
        );

      console.log(`📤 Enviando embed de confirmación para ${member.user.username}`);
      const confirmMessage = await message.reply({
        embeds: [confirmEmbed],
        components: [confirmButtons]
      }).catch(err => {
        console.error('❌ Error al enviar mensaje de confirmación:', err);
        throw err;
      });

      // 4️⃣ Handle button interactions
      const filter = (interaction) => 
        (interaction.customId === `warn_confirm_${member.id}` || interaction.customId === `warn_cancel_${member.id}`) &&
        interaction.user.id === message.author.id;

      const collector = confirmMessage.createMessageComponentCollector({ filter, time: 15000 });

      collector.on('collect', async (interaction) => {
        try {
          if (interaction.customId === `warn_cancel_${member.id}`) {
            console.log(`⏹️ Warn cancelado por ${message.author.tag}`);
            await interaction.update({
              content: '❌ Acción cancelada',
              embeds: [],
              components: []
            }).catch(e => console.error('Error al cancelar:', e));
            collector.stop();
            return;
          }

          if (interaction.customId === `warn_confirm_${member.id}`) {
            console.log(`✅ Warn confirmado para ${member.user.username}`);
            await interaction.deferUpdate().catch(e => console.error('Error al defer:', e));

            try {
              await global.warnsDatabase.addWarn(member.id, message.guild.id, reason, message.author.id);
              const count = await global.warnsDatabase.countWarns(member.id, message.guild.id);
              console.log(`📊 Total warns para ${member.user.username}: ${count}`);

              const embed = createLogEmbed(
                'WARN',
                'Miembro Advertido',
                member.user,
                message.author,
                reason,
                '',
                count
              );

              await confirmMessage.edit({
                embeds: [embed],
                components: []
              }).catch(e => console.error('Error al editar confirmación:', e));
              
              await sendLog(message.guild, embed).catch(e => console.error('Error al enviar log:', e));

              // Execute escalation based on warn count
              if (count >= 1 && count <= 7) {
                try {
                  const logsChannelId = process.env.LOGS_CHANNEL_ID;
                  const logsChannel = logsChannelId ? message.guild.channels.cache.get(logsChannelId) : null;
                  
                  const escalationResult = await executeEscalation(member, count, {
                    reason: reason,
                    moderator: message.author,
                    logChannel: logsChannel
                  });

                  console.log(`✅ Escalación ejecutada: ${escalationResult.action} - ${escalationResult.message}`);
                  
                  // Update embed with escalation result
                  const escalationEmbed = new (require('discord.js')).EmbedBuilder()
                    .setColor('#2F3136')
                    .setDescription(`<:emoji:1553786499064012901> **ADVERTENCIA APLICADA**`)
                    .addFields({
                      name: '\u200B',
                      value: `**Usuario:** ${member.user.toString()} (\`${member.user.tag}\`)\n` +
                            `**ID:** \`${member.id}\`\n` +
                            `**Total Warns:** \`${count}/7\`\n` +
                            `**Acción:** ${escalationResult.action.toUpperCase()}\n` +
                            `**Razón:** ${reason}\n` +
                            `**Moderador:** \`${message.author.tag}\`\n` +
                            `**Timestamp:** <t:${Math.floor(Date.now() / 1000)}:R>`,
                      inline: false
                    })
                    .setFooter({ text: 'MODERATION SYSTEM • DUELS CLANS' })
                    .setTimestamp();

                  await confirmMessage.edit({
                    embeds: [escalationEmbed],
                    components: []
                  }).catch(e => console.error('Error actualizando embed:', e));

                } catch (escalationError) {
                  console.error('❌ Error durante escalación:', escalationError);
                }
              }

              collector.stop();
            } catch (error) {
              console.error('❌ Error al procesar warn:', error);
              await confirmMessage.edit({
                content: '❌ Hubo un error al procesar la advertencia',
                embeds: [],
                components: []
              }).catch(e => console.error('Error al editar error:', e));
            }
          }
        } catch (error) {
          console.error('❌ Error en collector:', error);
        }
      });

      collector.on('end', () => {
        console.log(`⏱️ Tiempo agotado para warn de ${member.user.username}`);
        confirmMessage.edit({ components: [] }).catch(() => {});
      });

    } catch (error) {
      console.error('❌ Error en warn:', error);
      await message.reply('❌ Hubo un error al procesar el comando').catch(e => console.error('Error al responder:', e));
    }
  },
};
