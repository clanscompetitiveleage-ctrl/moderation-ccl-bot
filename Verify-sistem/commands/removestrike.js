const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const Staff = require('../database/models/Staff');
const GuildConfig = require('../database/models/GuildConfig');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('removestrike')
    .setDescription('Remove a strike from a staff member (Admin only)')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addUserOption(option =>
      option.setName('staff_member')
        .setDescription('The staff member to remove strike from')
        .setRequired(true)
    )
    .addIntegerOption(option =>
      option.setName('strike_number')
        .setDescription('Strike number to remove (1-based index)')
        .setRequired(true)
        .setMinValue(1)
        .setMaxValue(20)
    )
    .addStringOption(option =>
      option.setName('reason')
        .setDescription('Reason for removing the strike')
        .setRequired(true)
        .setMaxLength(500)
    ),

  execute: async (interaction, client) => {
    try {
      await interaction.deferReply({ ephemeral: false });

      const staffMember = interaction.options.getUser('staff_member');
      const strikeNumber = interaction.options.getInteger('strike_number');
      const reason = interaction.options.getString('reason');
      const removedBy = interaction.user.id;
      const guildId = interaction.guildId;

      // Verify admin has staff role (optional but recommended)
      const adminMember = await interaction.guild.members.fetch(removedBy).catch(() => null);
      const staffRoleId = process.env.STAFF_ROLE_ID;
      
      if (!adminMember || !adminMember.roles.cache.has(PermissionFlagsBits.Administrator)) {
        // This is already checked by setDefaultMemberPermissions, but we can add extra validation here
      }

      // Check if staff member is a bot
      if (staffMember.bot) {
        return interaction.editReply({
          content: '❌ Cannot remove strikes from bots.',
          ephemeral: false
        });
      }

      // Check if user is trying to remove their own strike
      if (staffMember.id === removedBy) {
        return interaction.editReply({
          content: '❌ You cannot remove strikes from yourself.',
          ephemeral: false
        });
      }

      // Find staff record
      const staffRecord = await Staff.findOne({
        discordId: staffMember.id,
        guildId: guildId
      });

      if (!staffRecord) {
        return interaction.editReply({
          content: `❌ ${staffMember.username} is not registered as a staff member.`,
          ephemeral: false
        });
      }

      // Check if strike number exists
      if (strikeNumber > staffRecord.strikes.length || strikeNumber < 1) {
        return interaction.editReply({
          content: `❌ Strike #${strikeNumber} does not exist. ${staffMember.username} has ${staffRecord.strikes.length} strike(s).`,
          ephemeral: false
        });
      }

      // Get the strike (convert to 0-based index)
      const strikeIndex = strikeNumber - 1;
      const strike = staffRecord.strikes[strikeIndex];

      // Check if strike is already dismissed or appealed
      if (strike.status !== 'active') {
        return interaction.editReply({
          content: `❌ Strike #${strikeNumber} is already ${strike.status}. Cannot remove.`,
          ephemeral: false
        });
      }

      // Mark strike as dismissed
      strike.status = 'dismissed';
      
      // Check if staff was suspended and has now fewer than 3 strikes
      const activeStrikes = staffRecord.getActiveStrikes().length;
      
      if (staffRecord.status === 'suspended' && activeStrikes < 3) {
        staffRecord.status = 'active';
      }

      await staffRecord.save();

      // Prepare removal embed
      const removalEmbed = new EmbedBuilder()
        .setColor('#00FF00')
        .setTitle('✅ Strike Removed')
        .setDescription(`Strike #${strikeNumber} has been removed from ${staffMember.username}`)
        .addFields(
          { name: '👤 Staff Member', value: `${staffMember} (\`${staffMember.id}\`)`, inline: true },
          { name: '🔴 Strike #', value: `${strikeNumber}`, inline: true },
          { name: '⏱️ Original Date', value: `<t:${Math.floor(new Date(strike.date).getTime() / 1000)}:D>`, inline: true },
          { name: '📋 Original Reason', value: `\`\`\`${strike.reason}\`\`\``, inline: false },
          { name: '📝 Removal Reason', value: `\`\`\`${reason}\`\`\``, inline: false },
          { name: '⚖️ Active Strikes Now', value: `${activeStrikes}/3`, inline: true },
          { name: '👨‍⚖️ Removed By', value: `${interaction.user} (\`${removedBy}\`)`, inline: true },
          { name: '📍 New Status', value: staffRecord.status === 'active' ? '🟢 Active' : '🔴 Suspended', inline: true }
        );

      if (staffRecord.status === 'active' && strikeIndex < 3) {
        removalEmbed.addFields(
          { name: '🎉 Note', value: 'Staff member has been unsuspended!', inline: false }
        );
      }

      removalEmbed
        .setFooter({ text: `Case ID: ${staffRecord._id}` })
        .setTimestamp();

      await interaction.editReply({ embeds: [removalEmbed] });

      // ✅ SEND LOG TO AUDIT CHANNEL
      const auditChannelId = process.env.AUDIT_CHANNEL_ID;
      
      if (auditChannelId) {
        const auditChannel = interaction.guild.channels.cache.get(auditChannelId);
        
        if (auditChannel) {
          try {
            const logEmbed = new EmbedBuilder()
              .setColor('#00FF00')
              .setTitle('✅ Staff Strike Removed')
              .setDescription(`A strike has been removed from a staff member`)
              .addFields(
                { name: '👤 Staff Member', value: `${staffMember} (\`${staffMember.id}\`)`, inline: false },
                { name: '🔴 Strike #', value: `${strikeNumber}`, inline: true },
                { name: '📋 Original Reason', value: `\`\`\`${strike.reason}\`\`\``, inline: false },
                { name: '📝 Removal Reason', value: `\`\`\`${reason}\`\`\``, inline: false },
                { name: '⚖️ Active Strikes', value: `${activeStrikes}/3`, inline: true },
                { name: '👨‍⚖️ Removed By', value: `${interaction.user} (\`${removedBy}\`)`, inline: true },
                { name: '⏱️ Time', value: `<t:${Math.floor(Date.now() / 1000)}:R>`, inline: true }
              );

            if (staffRecord.status === 'active' && strikeIndex < 3) {
              logEmbed.addFields(
                { name: '🎉 Action', value: '**Staff member has been unsuspended**', inline: false }
              );
            }

            logEmbed.setFooter({ text: `Case ID: ${staffRecord._id}` });

            await auditChannel.send({ embeds: [logEmbed] });
          } catch (error) {
            console.error('Error sending strike removal log:', error.message);
          }
        }
      }

      // ✅ NOTIFY STAFF MEMBER
      try {
        const notifyEmbed = new EmbedBuilder()
          .setColor('#00FF00')
          .setTitle('✅ Strike Removed')
          .setDescription(`A strike has been removed in ${interaction.guild.name}`)
          .addFields(
            { name: '🔴 Strike #', value: `${strikeNumber}`, inline: true },
            { name: '📋 Original Reason', value: `\`\`\`${strike.reason}\`\`\``, inline: false },
            { name: '📝 Removal Reason', value: `\`\`\`${reason}\`\`\``, inline: false },
            { name: '⚖️ Your Active Strikes', value: `${activeStrikes}/3`, inline: true },
            { name: '👨‍⚖️ Removed By', value: `${interaction.user.username}`, inline: true }
          );

        if (staffRecord.status === 'active' && strikeIndex < 3) {
          notifyEmbed
            .setColor('#00FF00')
            .addFields(
              { name: '🎉 GOOD NEWS', value: '**You have been unsuspended!** Your staff privileges are restored.', inline: false }
            );
        }

        notifyEmbed
          .setFooter({ text: `${interaction.guild.name} • Staff Strike System` })
          .setTimestamp();

        await staffMember.send({ embeds: [notifyEmbed] }).catch(() => {
          console.log(`⚠️ Could not DM ${staffMember.username} about strike removal`);
        });
      } catch (error) {
        console.error('Error notifying staff member:', error.message);
      }

      console.log(`✅ Strike #${strikeNumber} removed from ${staffMember.username}: ${reason}`);

    } catch (error) {
      console.error('Error in removestrike command:', error);
      await interaction.editReply({
        content: '❌ Error removing strike. Check bot logs.',
        ephemeral: false
      }).catch(() => {});
    }
  }
};
