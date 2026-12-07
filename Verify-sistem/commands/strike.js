const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, ButtonBuilder, ActionRowBuilder, ButtonStyle } = require('discord.js');
const Staff = require('../database/models/Staff');
const GuildConfig = require('../database/models/GuildConfig');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('staffstrike')
    .setDescription('Issue a strike to a staff member (Admin only)')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addUserOption(option =>
      option.setName('staff_member')
        .setDescription('The staff member to strike')
        .setRequired(true)
    )
    .addStringOption(option =>
      option.setName('reason')
        .setDescription('Reason for the strike')
        .setRequired(true)
        .setMinLength(10)
        .setMaxLength(500)
    )
    .addStringOption(option =>
      option.setName('severity')
        .setDescription('Severity level of the strike')
        .setRequired(false)
        .addChoices(
          { name: '🟡 Minor', value: 'minor' },
          { name: '🟠 Moderate', value: 'moderate' },
          { name: '🔴 Severe', value: 'severe' }
        )
    ),
  
  execute: async (interaction, client) => {
    try {
      await interaction.deferReply({ ephemeral: false });

      const staffMember = interaction.options.getUser('staff_member');
      const reason = interaction.options.getString('reason');
      const severity = interaction.options.getString('severity') || 'moderate';
      const issuedBy = interaction.user.id;
      const guildId = interaction.guildId;

      // Check if staff member is a bot
      if (staffMember.bot) {
        return interaction.editReply({
          content: '❌ Cannot issue strikes to bots.',
          ephemeral: false
        });
      }

      // Check if user is trying to strike themselves
      if (staffMember.id === issuedBy) {
        return interaction.editReply({
          content: '❌ You cannot issue a strike to yourself.',
          ephemeral: false
        });
      }

      // Get member object
      const member = await interaction.guild.members.fetch(staffMember.id).catch(() => null);
      
      if (!member) {
        return interaction.editReply({
          content: `❌ Could not find ${staffMember.username} in the guild.`,
          ephemeral: false
        });
      }

      // Verify they have staff role
      const staffRoleId = process.env.STAFF_ROLE_ID;
      if (!member.roles.cache.has(staffRoleId)) {
        return interaction.editReply({
          content: `❌ ${staffMember.username} does not have the staff role.`,
          ephemeral: false
        });
      }

      // Find or create staff record
      let staffRecord = await Staff.findOne({
        discordId: staffMember.id,
        guildId: guildId
      });

      if (!staffRecord) {
        staffRecord = new Staff({
          discordId: staffMember.id,
          guildId: guildId,
          discordUsername: staffMember.username,
          discordDisplayName: staffMember.displayName,
          staffRole: 'helper'
        });
      }

      // Check if staff member is already suspended (can't strike suspended staff)
      if (staffRecord.status === 'suspended') {
        return interaction.editReply({
          content: `⚠️ ${staffMember.username} is already suspended. They cannot receive strikes.`,
          ephemeral: false
        });
      }

      // Add the strike
      const strikeResult = staffRecord.addStrike(reason, issuedBy);
      const activeStrikes = staffRecord.getActiveStrikes().length;

      // Auto-suspend at 3 strikes
      if (activeStrikes >= 3) {
        staffRecord.status = 'suspended';
      }

      await staffRecord.save();

      // Prepare confirmation embed
      const confirmEmbed = new EmbedBuilder()
        .setColor('#FF6B6B')
        .setTitle('⚠️ Strike Issued')
        .setDescription(`Strike successfully issued to ${staffMember.username}`)
        .addFields(
          { name: '👤 Staff Member', value: `${staffMember} (\`${staffMember.id}\`)`, inline: true },
          { name: '📍 Severity', value: `${severity === 'minor' ? '🟡' : severity === 'moderate' ? '🟠' : '🔴'} ${severity.toUpperCase()}`, inline: true },
          { name: '📋 Reason', value: `\`\`\`${reason}\`\`\``, inline: false },
          { name: '⚖️ Active Strikes', value: `${activeStrikes}/3`, inline: true },
          { name: '👨‍⚖️ Issued By', value: `${interaction.user} (\`${issuedBy}\`)`, inline: true }
        );

      if (activeStrikes >= 3) {
        confirmEmbed.addFields(
          { name: '🚨 Status', value: '**STAFF MEMBER SUSPENDED** - 3 or more active strikes detected', inline: false }
        );
      }

      confirmEmbed
        .setFooter({ text: 'Staff members can appeal strikes using /appeal' })
        .setTimestamp();

      await interaction.editReply({ embeds: [confirmEmbed] });

      // ✅ SEND LOG TO AUDIT CHANNEL
      const auditChannelId = process.env.AUDIT_CHANNEL_ID;
      
      if (auditChannelId) {
        const auditChannel = interaction.guild.channels.cache.get(auditChannelId);
        
        if (auditChannel) {
          try {
            const logEmbed = new EmbedBuilder()
              .setColor('#FF6B6B')
              .setTitle('⚠️ Staff Strike Issued')
              .setDescription(`A strike has been issued to a staff member`)
              .addFields(
                { name: '👤 Staff Member', value: `${staffMember} (\`${staffMember.id}\`)`, inline: false },
                { name: '📋 Reason', value: `\`\`\`${reason}\`\`\``, inline: false },
                { name: '📍 Severity', value: `${severity === 'minor' ? '🟡' : severity === 'moderate' ? '🟠' : '🔴'} ${severity.toUpperCase()}`, inline: true },
                { name: '⚖️ Active Strikes', value: `${activeStrikes}/3`, inline: true },
                { name: '👨‍⚖️ Issued By', value: `${interaction.user} (\`${issuedBy}\`)`, inline: true },
                { name: '⏱️ Time', value: `<t:${Math.floor(Date.now() / 1000)}:R>`, inline: true }
              );

            if (activeStrikes >= 3) {
              logEmbed.addFields(
                { name: '🚨 Action', value: '**Staff member auto-suspended due to 3+ strikes**', inline: false }
              );
            }

            logEmbed.setFooter({ text: `Case ID: ${staffRecord._id}` });

            await auditChannel.send({ embeds: [logEmbed] });
          } catch (error) {
            console.error('Error sending strike log:', error.message);
          }
        }
      }

      // ✅ NOTIFY STAFF MEMBER
      try {
        const notifyEmbed = new EmbedBuilder()
          .setColor('#FF6B6B')
          .setTitle('⚠️ You Received a Strike')
          .setDescription(`You have received a strike in ${interaction.guild.name}`)
          .addFields(
            { name: '📍 Severity', value: `${severity === 'minor' ? '🟡' : severity === 'moderate' ? '🟠' : '🔴'} ${severity.toUpperCase()}`, inline: false },
            { name: '📋 Reason', value: `\`\`\`${reason}\`\`\``, inline: false },
            { name: '⚖️ Your Active Strikes', value: `${activeStrikes}/3`, inline: true },
            { name: '👨‍⚖️ Issued By', value: `${interaction.user.username}`, inline: true }
          );

        if (activeStrikes >= 3) {
          notifyEmbed
            .setColor('#CC0000')
            .addFields(
              { name: '🚨 WARNING', value: '**You have been suspended from the staff team** due to 3 or more active strikes. You can appeal this decision.', inline: false }
            );
        } else {
          notifyEmbed.addFields(
            { name: '💡 Note', value: `You will be suspended at 3 active strikes. Use \`/appeal\` to contest this strike.`, inline: false }
          );
        }

        notifyEmbed
          .setFooter({ text: `${interaction.guild.name} • Staff Strike System` })
          .setTimestamp();

        await staffMember.send({ embeds: [notifyEmbed] }).catch(() => {
          console.log(`⚠️ Could not DM ${staffMember.username} about strike`);
        });
      } catch (error) {
        console.error('Error notifying staff member:', error.message);
      }

      console.log(`⚠️ Strike issued to ${staffMember.username}: ${reason}`);

    } catch (error) {
      console.error('Error in strike command:', error);
      await interaction.editReply({
        content: '❌ Error issuing strike. Check bot logs.',
        ephemeral: true
      }).catch(() => {});
    }
  }
};
