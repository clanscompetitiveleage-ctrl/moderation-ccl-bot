const Log = require('../database/models/Log');
const GuildConfig = require('../database/models/GuildConfig');
const { EmbedBuilder } = require('discord.js');

/**
 * Log a verification
 * @param {Object} data - User data
 * @param {string} data.guildId - Guild ID
 * @param {string} data.discordId - Discord user ID
 * @param {string} data.discordUsername - Discord username
 * @param {string} data.linkedAccount - Linked Roblox account
 * @param {string} data.robloxId - Roblox ID
 * @param {Client} client - Discord client
 */
async function logVerification(data, client) {
  try {
    const { guildId, discordId, discordUsername, linkedAccount, robloxId } = data;

    // Save to MongoDB
    const log = new Log({
      guildId,
      discordId,
      discordUsername,
      linkedAccount,
      action: 'verified',
      details: {
        verifiedAt: new Date(),
        robloxId: robloxId
      }
    });

    await log.save();
    console.log(`📝 Log saved: ${discordUsername} -> ${linkedAccount}`);

    // Send to Discord log channel
    if (client) {
      await sendLogToDiscord(guildId, discordUsername, linkedAccount, robloxId, client);
    }

  } catch (error) {
    console.error('❌ Error logging verification:', error);
  }
}

/**
 * Send log to Discord channel
 */
async function sendLogToDiscord(guildId, discordUsername, robloxUsername, robloxId, client) {
  try {
    const guildConfig = await GuildConfig.findOne({ guildId });
    
    if (!guildConfig || !guildConfig.logChannelId) {
      console.log('⚠️ No log channel configured for this server');
      return;
    }

    const guild = client.guilds.cache.get(guildId);
    if (!guild) {
      console.log('⚠️ Guild not found');
      return;
    }

    const logChannel = guild.channels.cache.get(guildConfig.logChannelId);
    if (!logChannel) {
      console.log('⚠️ Log channel not found');
      return;
    }

    // Create professional embed
    const logEmbed = new EmbedBuilder()
      .setColor('#0096FF')
      .setTitle('🔐 Roblox account verified')
      .setDescription(
        `Discord: @${discordUsername} · 🎮 · \`${discordUsername}\` ( \`${guildId}\` )\n` +
        `Roblox username: ${robloxUsername}\n` +
        `Roblox ID: ${robloxId || 'N/A'}\n` +
        `Profile: https://www.roblox.com/users/${robloxId}/profile`
      )
      .setThumbnail('https://www.roblox.com/headshot-thumbnail/image?userId=' + (robloxId || '0') + '&width=420&height=420&format=png')
      .setFooter({ text: 'Clans Verify Bot' })
      .setTimestamp();

    await logChannel.send({ embeds: [logEmbed] });
    console.log(`✅ Log sent to Discord channel`);

  } catch (error) {
    console.error('❌ Error sending log to Discord:', error);
  }
}

/**
 * Log unverification
 */
async function logUnverification(data, client) {
  try {
    const { guildId, discordId, discordUsername, linkedAccount } = data;

    const log = new Log({
      guildId,
      discordId,
      discordUsername,
      linkedAccount,
      action: 'unverified',
      details: {
        unverifiedAt: new Date()
      }
    });

    await log.save();

    if (client) {
      const guildConfig = await GuildConfig.findOne({ guildId });
      
      if (guildConfig && guildConfig.logChannelId) {
        const guild = client.guilds.cache.get(guildId);
        if (guild) {
          const logChannel = guild.channels.cache.get(guildConfig.logChannelId);
          if (logChannel) {
            const logEmbed = new EmbedBuilder()
              .setColor('#FF6B6B')
              .setTitle('❌ Verification Removed')
              .addFields(
                { name: '👤 Discord User', value: `\`${discordUsername}\``, inline: true },
                { name: '🎮 Roblox Account', value: `\`${linkedAccount}\``, inline: true },
                { name: '⏰ Date', value: `<t:${Math.floor(Date.now() / 1000)}:f>`, inline: false }
              )
              .setFooter({ text: 'Clans Verify Bot' })
              .setTimestamp();

            await logChannel.send({ embeds: [logEmbed] });
          }
        }
      }
    }

  } catch (error) {
    console.error('❌ Error logging unverification:', error);
  }
}

module.exports = {
  logVerification,
  logUnverification,
  sendLogToDiscord
};
