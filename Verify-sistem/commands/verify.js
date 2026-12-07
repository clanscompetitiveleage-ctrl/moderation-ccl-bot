const { SlashCommandBuilder, EmbedBuilder, ButtonBuilder, ActionRowBuilder } = require('discord.js');
const User = require('../database/models/User');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('verify')
    .setDescription('Generate verification link for your Roblox account'),
  execute: async (interaction, client) => {
    try {
      await interaction.deferReply({ ephemeral: true });

      // ✅ VALIDATION: Check if user is already verified
      const existingUser = await User.findOne({
        discordId: interaction.user.id,
        guildId: interaction.guildId,
        status: 'verified'
      });

      if (existingUser) {
        return interaction.editReply({
          content: `❌ You are already verified on this server with the Roblox account: \`${existingUser.linkedAccount}\`\n\nYou cannot verify twice.`,
          ephemeral: true,
        });
      }

      // Generate code from web server
      const webUrl = process.env.WEB_URL || 'http://localhost:3000';
      
      try {
        // Call internal DB directly instead of HTTP self-call to avoid latency issues
        const Verification = require('../database/models/Verification');
        const mongoose = require('mongoose');

        if (mongoose.connection.readyState !== 1) {
          return interaction.editReply({
            content: '❌ Verification service temporarily unavailable. Try again in a moment.',
            ephemeral: true,
          });
        }

        // Generate code: uppercase consonants only (avoid Roblox filter)
        const consonants = 'BCDFGHJKLMNPQRSTVWXYZ';
        let code = '';
        for (let i = 0; i < 6; i++) {
          code += consonants.charAt(Math.floor(Math.random() * consonants.length));
        }

        const verification = new Verification({
          code,
          discordId: interaction.user.id,
          discordUsername: interaction.user.username,
          guildId: interaction.guildId,
          expiresAt: new Date(Date.now() + 15 * 60 * 1000)
        });
        await verification.save();

        const url = `${webUrl}/verify?code=${code}&userId=${interaction.user.id}`;

        // Create button with link
        const button = new ButtonBuilder()
          .setLabel('Verify Now')
          .setStyle(5) // Link button
          .setURL(url);

        const row = new ActionRowBuilder().addComponents(button);

        // Create embed
        const verifyEmbed = new EmbedBuilder()
          .setColor('#0099FF')
          .setTitle('🔐 Account Verification')
          .setDescription('Click the button below to verify your Roblox account')
          .addFields(
            { name: 'Discord User', value: interaction.user.username, inline: true },
            { name: 'Link valid for', value: '15 minutes', inline: true }
          )
          .setFooter({ text: 'This link is personal. Do not share it.' })
          .setTimestamp();

        await interaction.editReply({
          embeds: [verifyEmbed],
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

    } catch (error) {
      console.error('Error in verify command:', error);
      await interaction.editReply({
        content: '❌ An error occurred while generating the link. Try again.',
        ephemeral: true,
      });
    }
  },
};
