const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits } = require('discord.js');
const GuildConfig = require('../database/models/GuildConfig');
const { getOptionDescription, getExampleNickname } = require('../utils/nicknameFormatter');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('config')
    .setDescription('Ver la configuración actual del bot en el servidor')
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

      const config = await GuildConfig.findOne({ guildId: interaction.guildId });

      if (!config) {
        return interaction.editReply({
          content: '❌ El bot no está configurado en este servidor. Usa `/setup` para configurarlo.',
          ephemeral: true,
        });
      }

      const guild = await interaction.guild.fetch();
      const verificationRole = guild.roles.cache.get(config.verificationRoleId);
      const verificationChannel = guild.channels.cache.get(config.verificationChannelId);
      const logChannel = config.logChannelId ? guild.channels.cache.get(config.logChannelId) : null;

      const configEmbed = new EmbedBuilder()
        .setColor('#0099FF')
        .setTitle('⚙️ Configuración Actual del Bot')
        .setDescription(`Configuración del servidor: **${guild.name}**`)
        .addFields(
          { 
            name: '🎭 Rol de Verificación', 
            value: verificationRole ? `${verificationRole} (\`${config.verificationRoleId}\`)` : '❌ No encontrado',
            inline: false 
          },
          { 
            name: '💬 Canal de Verificación', 
            value: verificationChannel ? `${verificationChannel} (\`${config.verificationChannelId}\`)` : '❌ No encontrado',
            inline: false 
          },
          { 
            name: '📋 Canal de Logs', 
            value: config.logChannelId ? (logChannel ? `${logChannel} (\`${config.logChannelId}\`)` : '❌ No encontrado') : '❌ No configurado',
            inline: false 
          },
          { 
            name: '👤 Formato de Apodo', 
            value: `\`${getOptionDescription(config.nicknameOption)}\``,
            inline: false 
          },
          { 
            name: '👀 Ejemplo', 
            value: `${getExampleNickname(config.nicknameOption)}`,
            inline: false 
          },
          { 
            name: '🔒 Protección de Apodo', 
            value: config.nicknameProtectionEnabled ? '✅ Habilitada' : '❌ Deshabilitada',
            inline: true 
          },
          { 
            name: '📅 Última Actualización', 
            value: `<t:${Math.floor(config.updatedAt / 1000)}:R>`,
            inline: true 
          }
        )
        .setFooter({ text: 'Usa /setup para cambiar la configuración' })
        .setTimestamp();

      await interaction.editReply({ embeds: [configEmbed], ephemeral: true });
    } catch (error) {
      console.error('Error en comando config:', error);
      await interaction.editReply({
        content: '❌ Hubo un error al obtener la configuración.',
        ephemeral: true,
      });
    }
  },
};
