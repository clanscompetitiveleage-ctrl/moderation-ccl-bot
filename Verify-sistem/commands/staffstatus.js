const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const Staff = require('../database/models/Staff');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('staffstatus')
    .setDescription('Check staff member strikes and status')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addUserOption(option =>
      option.setName('staff_member')
        .setDescription('Staff member to check')
        .setRequired(false)
    ),

  execute: async (interaction, client) => {
    try {
      await interaction.deferReply({ ephemeral: false });

      const staffMember = interaction.options.getUser('staff_member') || interaction.user;
      const guildId = interaction.guildId;

      const staffRecord = await Staff.findOne({
        discordId: staffMember.id,
        guildId: guildId
      });

      if (!staffRecord) {
        return interaction.editReply({
          content: `❌ ${staffMember.username} is not registered as a staff member in this guild.`
        });
      }

      const activeStrikes = staffRecord.getActiveStrikes();
      const allStrikes = staffRecord.strikes;

      // Main Status Embed
      const statusEmbed = new EmbedBuilder()
        .setColor(staffRecord.status === 'suspended' ? '#CC0000' : staffRecord.status === 'loa' ? '#FFB84D' : '#00FF00')
        .setTitle(`📊 ${staffMember.username} - Staff Status`)
        .setThumbnail(staffMember.displayAvatarURL())
        .addFields(
          { name: '👤 User', value: `${staffMember} (\`${staffMember.id}\`)`, inline: true },
          { name: '📍 Role', value: staffRecord.staffRole.toUpperCase(), inline: true },
          { name: '⏳ Status', value: getStatusEmoji(staffRecord.status) + ' ' + staffRecord.status.toUpperCase(), inline: true },
          { name: '📅 Joined Staff', value: `<t:${Math.floor(staffRecord.joinedAt.getTime() / 1000)}:R>`, inline: true },
          { name: '⏱️ Last Updated', value: `<t:${Math.floor(staffRecord.updatedAt.getTime() / 1000)}:R>`, inline: true },
          { name: '📊 Total Actions', value: `${staffRecord.stats.totalActions || 0}`, inline: true }
        );

      // Add LOA info if active
      if (staffRecord.loa.active) {
        statusEmbed.addFields(
          { name: '🏖️ On Leave', value: `Ends <t:${Math.floor(staffRecord.loa.endDate.getTime() / 1000)}:R>`, inline: false }
        );
      }

      // Strikes Section
      const strikeHeader = new EmbedBuilder()
        .setColor(activeStrikes.length >= 3 ? '#CC0000' : activeStrikes.length >= 2 ? '#FF9900' : '#FFB84D')
        .setTitle(`⚖️ Strikes: ${activeStrikes.length}/3`)
        .setDescription(activeStrikes.length >= 3 ? '🚨 **SUSPENDED** - 3 or more active strikes' : activeStrikes.length > 0 ? `⚠️ ${activeStrikes.length} active strike(s)` : '✅ No active strikes');

      if (allStrikes.length > 0) {
        let strikeList = '';
        
        allStrikes.forEach((strike, index) => {
          const strikeNum = index + 1;
          const strikeStatus = strike.status === 'active' ? '🔴' : strike.status === 'dismissed' ? '⚫' : '🟡';
          const strikeDate = new Date(strike.date);
          
          strikeList += `**${strikeNum}. ${strikeStatus} ${strike.status.toUpperCase()}**\n`;
          strikeList += `📋 Reason: \`${strike.reason}\`\n`;
          strikeList += `📅 Date: <t:${Math.floor(strikeDate.getTime() / 1000)}:D>\n`;
          strikeList += `👨‍⚖️ Issued by: <@${strike.issuedBy}>\n\n`;
        });

        strikeHeader.addFields(
          { name: `All Strikes (${allStrikes.length})`, value: strikeList || 'None', inline: false }
        );
      } else {
        strikeHeader.addFields(
          { name: 'All Strikes', value: 'No strikes on record', inline: false }
        );
      }

      // Stats Section
      const statsEmbed = new EmbedBuilder()
        .setColor('#0099FF')
        .setTitle('📈 Moderation Statistics')
        .addFields(
          { name: 'Total Warns Issued', value: `${staffRecord.stats.totalWarns || 0}`, inline: true },
          { name: 'Total Bans', value: `${staffRecord.stats.totalBans || 0}`, inline: true },
          { name: 'Total Kicks', value: `${staffRecord.stats.totalKicks || 0}`, inline: true },
          { name: 'Last Action', value: staffRecord.stats.lastActionDate ? `<t:${Math.floor(staffRecord.stats.lastActionDate.getTime() / 1000)}:R>` : 'No actions yet', inline: false }
        );

      // Promotion History
      if (staffRecord.promotions.length > 0 || staffRecord.demotions.length > 0) {
        let historyText = '';

        staffRecord.promotions.forEach(promo => {
          const promoDate = new Date(promo.date);
          historyText += `✅ **Promoted to ${promo.promotedTo}** <t:${Math.floor(promoDate.getTime() / 1000)}:D>\n`;
          historyText += `   By: <@${promo.promotedBy}> | Reason: ${promo.reason || 'N/A'}\n`;
        });

        staffRecord.demotions.forEach(demo => {
          const demoDate = new Date(demo.date);
          historyText += `❌ **Demoted from ${demo.demotedFrom}** <t:${Math.floor(demoDate.getTime() / 1000)}:D>\n`;
          historyText += `   By: <@${demo.demotedBy}> | Reason: ${demo.reason || 'N/A'}\n`;
        });

        const historyEmbed = new EmbedBuilder()
          .setColor('#9933FF')
          .setTitle('📜 Role History')
          .setDescription(historyText);

        await interaction.editReply({
          embeds: [statusEmbed, strikeHeader, statsEmbed, historyEmbed]
        });
      } else {
        await interaction.editReply({
          embeds: [statusEmbed, strikeHeader, statsEmbed]
        });
      }

      console.log(`📊 ${staffMember.username}'s staff status retrieved`);

    } catch (error) {
      console.error('Error in staffstatus command:', error);
      await interaction.editReply({
        content: '❌ Error retrieving staff status.',
        ephemeral: true
      }).catch(() => {});
    }
  }
};

// Helper function to get status emoji
function getStatusEmoji(status) {
  switch (status) {
    case 'active':
      return '🟢';
    case 'loa':
      return '🟡';
    case 'suspended':
      return '🔴';
    case 'inactive':
      return '⚫';
    default:
      return '❓';
  }
}
