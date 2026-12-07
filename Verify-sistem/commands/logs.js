const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const Log = require('../database/models/Log');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('logs')
    .setDescription('Ver logs de verificaciones')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addNumberOption(option =>
      option.setName('cantidad')
        .setDescription('Cantidad de logs a mostrar')
        .setRequired(false)
    ),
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

      const cantidad = interaction.options.getNumber('cantidad') || 10;

      const logs = await Log.find({ guildId: interaction.guildId })
        .sort({ createdAt: -1 })
        .limit(cantidad);

      if (logs.length === 0) {
        return interaction.editReply({
          content: '❌ No hay logs de verificación',
          ephemeral: true,
        });
      }

      let logText = '```\n';
      logs.forEach((log, index) => {
        const date = new Date(log.createdAt).toLocaleString('es-ES');
        logText += `${index + 1}. ${log.discordUsername} → ${log.linkedAccount} (${date})\n`;
      });
      logText += '```';

      const logsEmbed = new EmbedBuilder()
        .setColor('#0099FF')
        .setTitle(`📋 Últimos ${logs.length} Logs`)
        .setDescription(logText)
        .setTimestamp();

      await interaction.editReply({ embeds: [logsEmbed], ephemeral: true });
    } catch (error) {
      console.error('Error en comando logs:', error);
      await interaction.editReply({
        content: '❌ Error al obtener logs',
        ephemeral: true,
      });
    }
  },
};
