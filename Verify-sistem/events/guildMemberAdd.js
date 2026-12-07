const User = require('../database/models/User');
const Verification = require('../database/models/Verification');

module.exports = {
  name: 'guildMemberAdd',
  async execute(member) {
    try {
      const guildId = member.guild.id;
      const userId = member.id;
      const username = member.user.username;

      console.log(`👋 ${username} joined the server (${guildId})`);

      // Clean up old verification codes for this user
      // Remove codes older than 24 hours (expired ones)
      const cutoffTime = new Date(Date.now() - 24 * 60 * 60 * 1000);
      
      const result = await Verification.deleteMany({
        discordId: userId,
        guildId,
        createdAt: { $lt: cutoffTime },
        verified: false // Only delete unused codes
      });

      if (result.deletedCount > 0) {
        console.log(`🗑️ Cleaned up ${result.deletedCount} expired verification code(s) for ${username}`);
      }

      // Check if user was previously verified
      const previousUser = await User.findOne({ 
        discordId: userId, 
        guildId
      });

      if (previousUser && previousUser.linkedAccount) {
        if (previousUser.status === 'unverified') {
          console.log(`✅ ${username} can re-verify with account: ${previousUser.linkedAccount}`);
          console.log(`ℹ️ They left the server and can now re-verify with their previous Roblox account`);
        } else if (previousUser.status === 'verified') {
          console.log(`ℹ️ ${username} is already verified with: ${previousUser.linkedAccount}`);
        }
      } else {
        console.log(`ℹ️ ${username} is a new user or has no previous verification`);
      }

    } catch (error) {
      console.error('Error in guildMemberAdd event:', error);
    }
  }
};
