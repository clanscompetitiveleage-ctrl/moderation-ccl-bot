const { EmbedBuilder } = require('discord.js');
const Staff = require('../database/models/Staff');

/**
 * Send or update the LOA board with active LOAs
 * @param {Guild} guild - Discord guild
 * @param {string} channelId - Channel ID where to send/update the board
 */
const updateLOABoard = async (guild, channelId) => {
  try {
    if (!channelId) {
      console.warn('⚠️ LOA_APPROVAL_CHANNEL_ID not configured');
      return null;
    }

    const channel = guild.channels.cache.get(channelId);
    if (!channel) {
      console.warn(`⚠️ LOA approval channel not found: ${channelId}`);
      return null;
    }

    const guildId = guild.id;

    // Get all active LOAs
    const activeLoAs = await Staff.find({
      guildId: guildId,
      'loa.active': true
    }).lean();

    if (activeLoAs.length === 0) {
      console.log('ℹ️ No active LOAs to display');
      
      // Try to find and delete old board message
      try {
        const messages = await channel.messages.fetch({ limit: 10 });
        const boardMessage = messages.find(m => 
          m.embeds && m.embeds[0] && m.embeds[0].title === '🏖️ Active LOAs'
        );
        if (boardMessage && boardMessage.author.id === guild.client.user.id) {
          await boardMessage.delete();
        }
      } catch (e) {
        // Ignore errors when fetching/deleting messages
      }
      return null;
    }

    // Create LOA board embed
    let loaList = '';
    for (const staff of activeLoAs) {
      try {
        const user = await guild.client.users.fetch(staff.discordId).catch(() => null);
        const username = user?.username || staff.discordUsername || 'Unknown User';
        const endDate = new Date(staff.loa.endDate);
        const now = new Date();
        const daysLeft = Math.ceil((endDate - now) / (1000 * 60 * 60 * 24));

        loaList += `**${username}**\n`;
        loaList += `📍 Type: ${staff.loa.type.toUpperCase()}\n`;
        loaList += `💬 Reason: ${staff.loa.reason || 'Not specified'}\n`;
        loaList += `📅 Ends: <t:${Math.floor(endDate.getTime() / 1000)}:R>\n`;
        loaList += `⏱️ Days Left: ${daysLeft > 0 ? daysLeft : 'Ended'}\n\n`;
      } catch (error) {
        console.error(`Error processing LOA for staff ${staff.discordId}:`, error);
      }
    }

    const boardEmbed = new EmbedBuilder()
      .setColor('#FFB84D')
      .setTitle('🏖️ Active LOAs')
      .setDescription(`${activeLoAs.length} staff member(s) are currently on LOA`)
      .addFields({
        name: 'Staff Members',
        value: loaList || 'None',
        inline: false
      })
      .setFooter({ text: 'LOA Board • Auto-updated' })
      .setTimestamp();

    // Try to find and update existing board message
    try {
      const messages = await channel.messages.fetch({ limit: 10 });
      const boardMessage = messages.find(m => 
        m.embeds && m.embeds[0] && m.embeds[0].title === '🏖️ Active LOAs' && 
        m.author.id === guild.client.user.id
      );

      if (boardMessage) {
        await boardMessage.edit({ embeds: [boardEmbed] });
        console.log('✅ LOA board updated');
        return boardMessage;
      }
    } catch (error) {
      console.error('⚠️ Error finding existing LOA board message:', error.message);
    }

    // If no existing message, send a new one
    try {
      const sentMessage = await channel.send({ embeds: [boardEmbed] });
      console.log('✅ LOA board created');
      return sentMessage;
    } catch (error) {
      console.error('❌ Error sending LOA board:', error.message);
      return null;
    }

  } catch (error) {
    console.error('❌ Error updating LOA board:', error);
    return null;
  }
};

module.exports = {
  updateLOABoard
};
