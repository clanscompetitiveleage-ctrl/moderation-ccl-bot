const { SlashCommandBuilder, PermissionFlagsBits } = require('discord.js');
const User = require('../database/models/User');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('sync')
    .setDescription('Sincronizar datos de verificación')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
  execute: async (interaction, client) => {
    try {
      await interaction.deferReply({ ephemeral: true });

      // Check if user is admin or has MOD_ROLE_ID
      const modRoleId = process.env.MOD_ROLE_ID;
      const isAdmin = interaction.member.permissions.has(PermissionFlagsBits.Administrator);
      const isModerator = modRoleId && interaction.member.roles.cache.has(modRoleId);

      if (!isAdmin && !isModerator) {
        return interaction.editReply({
          content: '❌ Solo administradores o moderadores pueden usar este comando.',
          ephemeral: true,
        });
      }

      const users = await User.find({
        guildId: interaction.guildId,
        status: 'verified',
      });

      const guild = await interaction.guild.fetch();
      let synced = 0;

      for (const user of users) {
        try {
          const member = await guild.members.fetch(user.discordId);
          synced++;
        } catch (error) {
          console.warn(`Usuario ${user.discordId} no encontrado en el servidor`);
        }
      }

      await interaction.editReply({
        content: `✅ Sincronización completada\n📊 ${synced} usuarios verificados`,
        ephemeral: true,
      });
    } catch (error) {
      console.error('Error en comando sync:', error);
      await interaction.editReply({
        content: '❌ Error en sincronización',
        ephemeral: true,
      });
    }
  },
};
