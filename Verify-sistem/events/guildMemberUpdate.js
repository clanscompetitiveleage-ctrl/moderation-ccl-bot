const User = require('../database/models/User');
const GuildConfig = require('../database/models/GuildConfig');
const { EmbedBuilder } = require('discord.js');

module.exports = {
  name: 'guildMemberUpdate',
  async execute(oldMember, newMember) {
    try {
      const guildId = newMember.guild.id;
      const userId = newMember.id;
      const username = newMember.user.username;

      // Only process nickname changes
      if (oldMember.nickname === newMember.nickname) {
        return;
      }

      console.log(`👤 Nickname change detected for ${username}`);
      console.log(`   Old: ${oldMember.nickname || '(no nickname)'}`);
      console.log(`   New: ${newMember.nickname || '(no nickname)'}`);

      // Find user's verification record
      const user = await User.findOne({
        discordId: userId,
        guildId: guildId,
        status: 'verified'
      });

      // If not verified, ignore
      if (!user) {
        console.log(`ℹ️ ${username} is not verified, no action needed`);
        return;
      }

      // Check if nickname protection is enabled
      if (!user.nicknameProtected || !user.protectedNickname) {
        console.log(`ℹ️ ${username} doesn't have nickname protection enabled`);
        return;
      }

      // ✅ PROTECTION: Revert nickname if changed
      const originalNickname = user.protectedNickname;
      
      console.log(`🔒 Nickname protection triggered for ${username}`);
      console.log(`   Expected: ${originalNickname}`);
      console.log(`   Attempted: ${newMember.nickname || '(no nickname)'}`);

      try {
        // Revert the nickname
        await newMember.setNickname(originalNickname);
        console.log(`✅ Nickname reverted for ${username}`);
      } catch (error) {
        console.error(`❌ Error reverting nickname for ${username}:`, error.message);
        return;
      }

      // ✅ LOG: Send log to moderation channel
      const guildConfig = await GuildConfig.findOne({ guildId: guildId });
      
      if (guildConfig && guildConfig.logChannelId) {
        const logChannel = newMember.guild.channels.cache.get(guildConfig.logChannelId);
        
        if (logChannel) {
          try {
            const logEmbed = new EmbedBuilder()
              .setColor('#FF6B6B') // Red color
              .setTitle('🔒 Nickname Protection Triggered')
              .setDescription(`User attempted to change their protected nickname`)
              .addFields(
                { name: '👤 User', value: `${newMember.user} (\`${userId}\`)`, inline: true },
                { name: '🔗 Roblox Account', value: `\`${user.linkedAccount}\``, inline: true },
                { name: '📝 Protected Nickname', value: `\`${originalNickname}\``, inline: false },
                { name: '❌ Attempted Nickname', value: `\`${newMember.nickname || '(no nickname)'}\``, inline: false },
                { name: '⏱️ Time', value: `<t:${Math.floor(Date.now() / 1000)}:R>`, inline: true },
                { name: '📍 Action', value: 'Nickname reverted automatically', inline: true }
              )
              .setFooter({ text: 'Nickname protection is enabled for verified users' })
              .setTimestamp();

            await logChannel.send({ embeds: [logEmbed] });
            console.log(`📋 Log sent to ${logChannel.name}`);
          } catch (error) {
            console.error(`❌ Error sending log:`, error.message);
          }
        } else {
          console.warn(`⚠️ Log channel not found: ${guildConfig.logChannelId}`);
        }
      } else {
        console.log(`ℹ️ No log channel configured for guild ${guildId}`);
      }

      // ✅ OPTIONAL: DM the user about the protection
      try {
        const dmEmbed = new EmbedBuilder()
          .setColor('#0099FF')
          .setTitle('🔒 Nickname Protection Active')
          .setDescription('Your nickname is protected and cannot be changed manually.')
          .addFields(
            { name: '📝 Your Protected Nickname', value: `\`${originalNickname}\``, inline: false },
            { name: 'ℹ️ Why?', value: 'Your server requires a specific nickname format for verification.', inline: false },
            { name: '❓ Questions?', value: 'Contact a server moderator if you believe this is a mistake.', inline: false }
          )
          .setFooter({ text: 'This protection helps maintain server organization' })
          .setTimestamp();

        await newMember.user.send({ embeds: [dmEmbed] }).catch(() => {
          console.log(`⚠️ Could not DM ${username} (DMs disabled or user blocked)`);
        });
      } catch (error) {
        console.warn(`⚠️ Error sending DM:`, error.message);
      }

    } catch (error) {
      console.error('Error in guildMemberUpdate event:', error);
    }
  }
};
