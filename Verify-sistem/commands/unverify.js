const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const User = require('../database/models/User');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('unverify')
    .setDescription('Remove verification from a user')
    .addUserOption(option => 
      option
        .setName('user')
        .setDescription('The user to unverify')
        .setRequired(true)
    ),
  execute: async (interaction) => {
    try {
      await interaction.deferReply({ ephemeral: true });

      // Only allow admins
      if (!interaction.member.permissions.has('ADMINISTRATOR')) {
        return interaction.editReply({
          content: '❌ Only administrators can use this command',
          ephemeral: true
        });
      }

      const targetUser = interaction.options.getUser('user');
      const guildId = interaction.guildId;

      // Find and unverify the user
      const result = await User.findOneAndUpdate(
        { discordId: targetUser.id, guildId, status: 'verified' },
        { status: 'unverified', linkedAccount: null },
        { new: true }
      );

      if (!result) {
        return interaction.editReply({
          content: `❌ User ${targetUser.username} is not verified or doesn't exist in this server`,
          ephemeral: true
        });
      }

      const embed = new EmbedBuilder()
        .setColor(0xE74C3C)
        .setTitle('❌ User Unverified')
        .addFields(
          { name: 'Discord User', value: targetUser.toString(), inline: true },
          { name: 'Previous Account', value: result.linkedAccount || 'N/A', inline: true },
          { name: 'Status', value: 'Unverified', inline: true }
        )
        .setTimestamp();

      await interaction.editReply({
        embeds: [embed],
        ephemeral: true
      });

      console.log(`✅ User ${targetUser.username} unverified by ${interaction.user.username}`);
    } catch (error) {
      console.error('Error in unverify command:', error);
      await interaction.editReply({
        content: '❌ An error occurred while unverifying the user',
        ephemeral: true
      });
    }
  }
};
