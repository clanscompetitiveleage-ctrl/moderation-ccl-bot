const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, ButtonBuilder, ActionRowBuilder, ButtonStyle } = require('discord.js');
const GuildConfig = require('../database/models/GuildConfig');
const { getOptionDescription, getExampleNickname } = require('../utils/nicknameFormatter');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('setup')
    .setDescription('Configurar el bot en el servidor')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addRoleOption(option =>
      option.setName('rol_verificacion')
        .setDescription('Rol a asignar cuando se verifique un usuario')
        .setRequired(true)
    )
    .addChannelOption(option =>
      option.setName('canal_verificacion')
        .setDescription('Canal donde se envían los comandos de verificación')
        .setRequired(true)
    )
    .addChannelOption(option =>
      option.setName('canal_logs')
        .setDescription('Canal para registrar nuevas verificaciones')
        .setRequired(false)
    )
    .addStringOption(option =>
      option.setName('formato_apodo')
        .setDescription('Formato del apodo después de verificar')
        .setRequired(false)
        .addChoices(
          { name: 'Display Name (@Roblox) - Ejemplo: MaxGamer (@JuanPithoRiko)', value: 'option1' },
          { name: 'Roblox Username - Ejemplo: JuanPithoRiko', value: 'option2' },
          { name: 'Roblox Display Name - Ejemplo: MaxGamer', value: 'option3' },
          { name: 'Discord Username - Ejemplo: gordo_bailando', value: 'option4' },
          { name: 'Discord Global Name - Ejemplo: Gordo Bailando', value: 'option5' }
        )
    )
    .addBooleanOption(option =>
      option.setName('proteger_apodo')
        .setDescription('¿Proteger el apodo contra cambios manuales?')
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

      const verificationRole = interaction.options.getRole('rol_verificacion');
      const verificationChannel = interaction.options.getChannel('canal_verificacion');
      const logChannel = interaction.options.getChannel('canal_logs');
      const nicknameOption = interaction.options.getString('formato_apodo') || 'option1';
      const protectNickname = interaction.options.getBoolean('proteger_apodo') !== false;

      let config = await GuildConfig.findOne({ guildId: interaction.guildId });

      if (!config) {
        config = new GuildConfig({
          guildId: interaction.guildId,
          verificationRoleId: verificationRole.id,
          verificationChannelId: verificationChannel.id,
          logChannelId: logChannel?.id || null,
          nicknameOption: nicknameOption,
          nicknameProtectionEnabled: protectNickname,
        });
      } else {
        config.verificationRoleId = verificationRole.id;
        config.verificationChannelId = verificationChannel.id;
        config.logChannelId = logChannel?.id || null;
        config.nicknameOption = nicknameOption;
        config.nicknameProtectionEnabled = protectNickname;
      }

      await config.save();

      const setupEmbed = new EmbedBuilder()
        .setColor('#00FF00')
        .setTitle('✅ Configuración Completada')
        .setDescription('El bot ha sido configurado correctamente en tu servidor.')
        .addFields(
          { name: '🎭 Rol de Verificación', value: `${verificationRole}`, inline: true },
          { name: '💬 Canal de Verificación', value: `${verificationChannel}`, inline: true },
          { name: '📋 Canal de Logs', value: logChannel ? `${logChannel}` : 'No configurado', inline: true },
          { name: '👤 Formato de Apodo', value: `\`${getOptionDescription(nicknameOption)}\``, inline: false },
          { name: '👀 Ejemplo', value: `${getExampleNickname(nicknameOption)}`, inline: false },
          { name: '🔒 Protección de Apodo', value: protectNickname ? '✅ Habilitada' : '❌ Deshabilitada', inline: true },
        )
        .setFooter({ text: 'Usa /verify para que los usuarios se verifiquen' })
        .setTimestamp();

      await interaction.editReply({ embeds: [setupEmbed], ephemeral: true });

      const infoEmbed = new EmbedBuilder()
        .setColor('#0099FF')
        .setTitle('🔐 Sistema de Verificación Activado')
        .setDescription('Para acceder al servidor, debes verificar tu cuenta de Roblox.')
        .addFields(
          { name: 'Qué sucede después de verificar', value: `✅ Recibirás el rol de verificado\n✅ Tu apodo será: ${getExampleNickname(nicknameOption)}\n${protectNickname ? '🔒 Tu apodo está protegido contra cambios\n' : ''}✅ Podrás acceder a los canales del servidor`, inline: false }
        )
        .setTimestamp();

      // Create verification button
      const verifyButton = new ButtonBuilder()
        .setLabel('🔐 Verificar Cuenta')
        .setStyle(ButtonStyle.Primary)
        .setCustomId(`verify_button_${interaction.guildId}`);

      const row = new ActionRowBuilder().addComponents(verifyButton);

      await verificationChannel.send({ embeds: [infoEmbed], components: [row] });
    } catch (error) {
      console.error('Error en comando setup:', error);
      await interaction.editReply({
        content: '❌ Hubo un error al configurar el bot.',
        ephemeral: true,
      });
    }
  },
};
