const User = require('../database/models/User');
const GuildConfig = require('../database/models/GuildConfig');
const Log = require('../database/models/Log');

/**
 * Sync roles for a user
 * @param {Guild} guild - Discord server
 * @param {User} user - Database user
 * @param {GuildConfig} config - Server configuration
 */
async function syncUserRole(guild, user, config) {
  try {
    const member = await guild.members.fetch(user.discordId);
    if (!member) return;

    const role = guild.roles.cache.get(config.verificationRoleId);
    if (!role) return;

    if (user.status === 'verified' && !member.roles.cache.has(role.id)) {
      // Add role
      await member.roles.add(role);
      console.log(`✅ Role synced (added) for ${user.discordUsername}`);
    } else if (user.status !== 'verified' && member.roles.cache.has(role.id)) {
      // Remove role
      await member.roles.remove(role);
      console.log(`❌ Role synced (removed) for ${user.discordUsername}`);

      // Log in database
      const log = new Log({
        guildId: guild.id,
        discordId: user.discordId,
        discordUsername: user.discordUsername,
        linkedAccount: user.linkedAccount,
        action: 'role_removed',
        details: {
          reason: 'Status change to unverified',
        },
      });
      await log.save();
    }
  } catch (error) {
    console.error('Error syncing role:', error);
  }
}

/**
 * Sync all roles in a server
 * @param {Guild} guild - Discord server
 */
async function syncAllRoles(guild) {
  try {
    const config = await GuildConfig.findOne({ guildId: guild.id });
    if (!config) return;

    const users = await User.find({ guildId: guild.id });

    for (const user of users) {
      await syncUserRole(guild, user, config);
    }

    console.log(`✅ Synchronization completed for ${guild.name}`);
  } catch (error) {
    console.error('Error syncing roles:', error);
  }
}

module.exports = {
  syncUserRole,
  syncAllRoles,
};
