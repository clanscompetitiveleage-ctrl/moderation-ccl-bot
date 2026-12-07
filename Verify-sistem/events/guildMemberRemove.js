const User = require('../database/models/User');

module.exports = {
  name: 'guildMemberRemove',
  async execute(member) {
    try {
      const guildId = member.guild.id;
      const userId = member.id;
      const username = member.user.username;

      console.log(`👋 ${username} left the server (${guildId})`);

      // Find the user's verification record
      const user = await User.findOne({ discordId: userId, guildId });

      if (!user) {
        console.log(`ℹ️ ${username} had no verification record`);
        return;
      }

      // Store the linked account before unverifying (for re-verification if they rejoin)
      const linkedAccount = user.linkedAccount;

      // Update: Set status to unverified but KEEP linkedAccount for re-verification
      const result = await User.findOneAndUpdate(
        { discordId: userId, guildId },
        { 
          status: 'unverified',
          // Keep linkedAccount so they can re-verify with the same Roblox account
          // Remove protected nickname
          protectedNickname: null,
          nicknameProtected: false
        },
        { new: true }
      );

      if (result && linkedAccount) {
        console.log(`✅ ${username} unverified | Can re-verify with: ${linkedAccount}`);
      } else if (result) {
        console.log(`✅ Verification removed for ${username}`);
      }
    } catch (error) {
      console.error('Error in guildMemberRemove event:', error);
    }
  }
};
