const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const User = require('../database/models/User');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('status')
    .setDescription('Ver tu estado de verificación'),
  execute: async (interaction, client) => {
    try {
      await interaction.deferReply({ ephemeral: true });

      const user = await User.findOne({
        discordId: interaction.user.id,
        guildId: interaction.guildId,
      });

      if (!user || user.status !== 'verified') {
        return interaction.editReply({
          content: '❌ No estás verificado en este servidor',
          ephemeral: true,
        });
      }

      const statusEmbed = new EmbedBuilder()
        .setColor('#00FF00')
        .setTitle('✅ Estado de Verificación')
        .addFields(
          { name: 'Usuario Discord', value: interaction.user.username, inline: true },
          { name: 'Cuenta Roblox', value: user.linkedAccount, inline: true },
          { name: 'Estado', value: 'Verificado ✅', inline: true },
          { name: 'Verificado en', value: `<t:${Math.floor(user.linkedAt / 1000)}:R>`, inline: true }
        )
        .setThumbnail(interaction.user.displayAvatarURL())
        .setTimestamp();

      await interaction.editReply({ embeds: [statusEmbed], ephemeral: true });
    } catch (error) {
      console.error('Error en comando status:', error);
      await interaction.editReply({
        content: '❌ Error al obtener estado',
        ephemeral: true,
      });
    }
  },
};
