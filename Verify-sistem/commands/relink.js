const { SlashCommandBuilder, EmbedBuilder, ButtonBuilder, ActionRowBuilder } = require('discord.js');
const axios = require('axios');
const User = require('../database/models/User');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('relink')
    .setDescription('Re-link your previously verified Roblox account'),
  execute: async (interaction, client) => {
    try {
      await interaction.deferReply({ ephemeral: true });

      // Check if user has a previous record in this guild
      const previousUser = await User.findOne({
        discordId: interaction.user.id,
        guildId: interaction.guildId,
      });

      // Case 1: User is already verified
      if (previousUser && previousUser.status === 'verified') {
        return interaction.editReply({
          content: `✅ You are already verified on this server with: \`${previousUser.linkedAccount}\`\n\nNo need to re-link. Use \`/status\` to check your verification.`,
          ephemeral: true,
        });
      }

      // Case 2: User has a previous account but is unverified (left and came back)
      if (previousUser && previousUser.status === 'unverified' && previousUser.linkedAccount) {
        const robloxUsername = previousUser.linkedAccount;

        const confirmEmbed = new EmbedBuilder()
          .setColor('#0099FF')
          .setTitle('🔐 Re-Link Verification')
          .setDescription(`We found your previous Roblox account! You can quickly re-verify with:`)
          .addFields(
            { name: '🎮 Previous Roblox Account', value: `\`${robloxUsername}\``, inline: true },
            { name: '⏱️ Process', value: 'Faster than the first time!', inline: true }
          )
          .setFooter({ text: 'You can still verify with a different account by using /verify' })
          .setTimestamp();

        // Generate new verification code
        const webUrl = process.env.WEB_URL || 'http://localhost:3000';
        
        try {
          const response = await axios.get(
            `${webUrl}/api/verify/generate/${interaction.user.id}?username=${interaction.user.username}&guildId=${interaction.guildId}`
          );

          if (!response.data.success) {
            return interaction.editReply({
              content: '❌ Error generating verification link',
              ephemeral: true,
            });
          }

          const { url } = response.data;

          // Create button
          const button = new ButtonBuilder()
            .setLabel('Re-Verify Now')
            .setStyle(5) // Link button
            .setURL(url);

          const row = new ActionRowBuilder().addComponents(button);

          await interaction.editReply({
            embeds: [confirmEmbed],
            components: [row],
            ephemeral: true
          });

        } catch (error) {
          console.error('Error connecting with web server:', error.message);
          return interaction.editReply({
            content: `❌ Error connecting with verification server: ${error.message}`,
            ephemeral: true,
          });
        }

        return;
      }

      // Case 3: New user with no previous record
      const noRecordEmbed = new EmbedBuilder()
        .setColor('#FF9900')
        .setTitle('ℹ️ No Previous Verification Found')
        .setDescription('You don\'t have a previous verification record on this server.')
        .addFields(
          { name: 'What to do', value: 'Use `/verify` to start the verification process from scratch', inline: false }
        )
        .setTimestamp();

      await interaction.editReply({
        embeds: [noRecordEmbed],
        ephemeral: true
      });

    } catch (error) {
      console.error('Error in relink command:', error);
      await interaction.editReply({
        content: '❌ An error occurred while processing your re-link request.',
        ephemeral: true,
      });
    }
  },
};
