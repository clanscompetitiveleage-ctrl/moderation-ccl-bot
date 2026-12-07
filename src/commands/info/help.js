const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');

module.exports = {
  name: 'help',
  moderatorOnly: false,
  execute: async (message, args) => {
    // Categorías del help
    const categories = {
      home: {
        title: '📋 Comandos de Duels Clans',
        description: 'Sistema de Moderación Completo para Duels Clans\n\n**Selecciona una categoría con los botones abajo:**',
        fields: [
          {
            name: '🔐 Verificación',
            value: 'Sistema de verificación Roblox con auto-detección',
            inline: true
          },
          {
            name: '📅 Leave of Absence',
            value: 'Gestión de LOA para staff',
            inline: true
          },
          {
            name: '⚡ Staff Strikes',
            value: 'Sistema de infracciones',
            inline: true
          },
          {
            name: '⚠️ Advertencias',
            value: '7-stage escalation system',
            inline: true
          },
          {
            name: '🔨 Moderación',
            value: 'Comandos de moderación general',
            inline: true
          },
          {
            name: '🏷️ Roles',
            value: 'Gestión de roles y miembros',
            inline: true
          }
        ],
        footer: 'MODERATION SYSTEM • DUELS CLANS'
      },
      verification: {
        title: '🔐 Sistema de Verificación',
        description: '**Verificación de Roblox con auto-detección de código en biografía**\n\n' +
          '`,verify` - Generar link de verificación\n' +
          '`,relink` - Re-vincular cuenta Roblox\n' +
          '`,unverify <usuario>` - Remover verificación (Admin)\n' +
          '`,setup` - Configurar bot (Admin)\n' +
          '`,sync` - Sincronizar datos (Admin)\n' +
          '`,status` - Ver tu estado\n' +
          '`,logs` - Ver logs (Admin)\n\n' +
          '**Cómo funciona:**\n' +
          '• Botón en embed → Link de verificación\n' +
          '• Auto-detección de código en bio cada 5 segundos\n' +
          '• Asignación automática de roles\n' +
          '• Protección de apodo personalizado',
        footer: 'MODERATION SYSTEM • DUELS CLANS'
      },
      loa: {
        title: '📅 Leave of Absence (LOA)',
        description: '**Sistema de ausencias para staff**\n\n' +
          '`,loa request` - Solicitar un LOA\n' +
          '`,loa status` - Ver estado de tu LOA\n' +
          '`,loa-admin approve <usuario>` - Aprobar LOA (Admin)\n' +
          '`,loa-admin reject <usuario>` - Rechazar LOA (Admin)\n' +
          '`,loa-admin end <usuario>` - Finalizar LOA (Admin)\n' +
          '`,loa-admin force <usuario>` - Forzar LOA (Admin)\n' +
          '`,loa-admin remove <usuario>` - Remover LOA (Admin)\n\n' +
          '**Cómo funciona:**\n' +
          '• Usuario solicita LOA\n' +
          '• Admin aprueba → recibe rol LOA, pierde roles staff\n' +
          '• Admin finaliza → se restauran roles staff\n' +
          '• Board automático que se actualiza\n' +
          '• Se borran mensajes de aprobación/rechazo',
        footer: 'MODERATION SYSTEM • DUELS CLANS'
      },
      strikes: {
        title: '⚡ Staff Strike System',
        description: '**Sistema de infracciones para staff**\n\n' +
          '`,staffstrike <usuario> <severidad> [razón]` - Emitir strike (Admin)\n' +
          '`,removestrike <usuario> <número>` - Remover strike (Admin)\n' +
          '`,staffstatus <usuario>` - Ver strikes (Admin)\n\n' +
          '**Severidad:**\n' +
          '🟡 Minor - Comportamiento leve\n' +
          '🟠 Moderate - Violación de reglas\n' +
          '🔴 Severe - Conducta inapropiada grave\n\n' +
          '**Características:**\n' +
          '• Registra infracciones de staff\n' +
          '• Base de datos persistente (MongoDB)\n' +
          '• Historial completo por usuario\n' +
          '• Solo ADMIN puede usar',
        footer: 'MODERATION SYSTEM • DUELS CLANS'
      },
      warns: {
        title: '⚠️ Sistema de Advertencias',
        description: '**7-stage escalation system con auto-kick**\n\n' +
          '`,warn <usuario> [razón]` - Advertir usuario\n' +
          '`,warns <usuario>` - Ver advertencias\n' +
          '`,unwarn <usuario> <número>` - Remover warn\n' +
          '`,clearwarns <usuario>` - Eliminar todos\n' +
          '`,warnsettings` - Ver configuración\n' +
          '`,warntest` - Diagnóstico (Admin)\n\n' +
          '**Escalación:**\n' +
          '1️⃣-2️⃣ Warn: ⚠️ Advertencia\n' +
          '3️⃣ Warn: 🔒 Timeout 24h\n' +
          '4️⃣ Warn: ⚠️ Advertencia\n' +
          '5️⃣ Warn: 🔒 Timeout 7 días\n' +
          '6️⃣ Warn: ⚠️ Advertencia\n' +
          '7️⃣ Warn: 🚪 KICK automático\n\n' +
          '**Características:**\n' +
          '• Almacenamiento persistente\n' +
          '• Timeouts automáticos\n' +
          '• Solo STAFF_ROLE_ID',
        footer: 'MODERATION SYSTEM • DUELS CLANS'
      },
      moderation: {
        title: '🔨 Moderación General',
        description: '**Comandos de moderación del servidor**\n\n' +
          '`,kick <usuario> [razón]` - Expulsar\n' +
          '`,ban <usuario> [razón]` - Banear\n' +
          '`,unban <userId>` - Desbanear\n' +
          '`,timeout <usuario> <duración> [razón]` - Silenciar (3d, 1h, 30m)\n' +
          '`,untimeout <usuario>` - Remover silencio\n' +
          '`,mute <usuario>` - Silenciar en voz\n' +
          '`,unmute <usuario>` - Dessilenciar en voz\n' +
          '`,deafen <usuario>` - Ensordecimiento\n' +
          '`,undeafen <usuario>` - Remover ensordecimiento\n' +
          '`,purge <cantidad>` - Eliminar mensajes (máx 1000)\n\n' +
          '**Nota:** Solo STAFF_ROLE_ID puede usar',
        footer: 'MODERATION SYSTEM • DUELS CLANS'
      },
      roles: {
        title: '🏷️ Gestión de Roles',
        description: '**Comandos para gestionar roles**\n\n' +
          '`,addrole <usuario> <rol>` - Agregar rol\n' +
          '`,removerole <usuario> <rol>` - Remover rol\n' +
          '`,rolemembers <rol>` - Ver miembros de rol\n\n' +
          '**Características:**\n' +
          '• Búsqueda flexible de usuarios y roles\n' +
          '• Paginación para roles grandes\n' +
          '• Solo STAFF_ROLE_ID puede usar\n\n' +
          '**Ejemplo:**\n' +
          '`,addrole @user @moderator`\n' +
          '`,rolemembers moderator`',
        footer: 'MODERATION SYSTEM • DUELS CLANS'
      }
    };

    // Función para crear embed
    const createCategoryEmbed = (category) => {
      const embed = new EmbedBuilder()
        .setTitle(category.title)
        .setDescription(category.description)
        .setColor('#2F3136')
        .setTimestamp()
        .setFooter({ text: category.footer });
      
      if (category.fields) {
        embed.addFields(category.fields);
      }
      
      return embed;
    };

    // Función para crear botones
    const createButtons = () => {
      return new ActionRowBuilder()
        .addComponents(
          new ButtonBuilder()
            .setCustomId('help_verification')
            .setLabel('🔐 Verificación')
            .setStyle(ButtonStyle.Secondary),
          new ButtonBuilder()
            .setCustomId('help_loa')
            .setLabel('📅 LOA')
            .setStyle(ButtonStyle.Secondary),
          new ButtonBuilder()
            .setCustomId('help_strikes')
            .setLabel('⚡ Strikes')
            .setStyle(ButtonStyle.Secondary),
          new ButtonBuilder()
            .setCustomId('help_warns')
            .setLabel('⚠️ Warns')
            .setStyle(ButtonStyle.Secondary)
        );
    };

    const createButtons2 = () => {
      return new ActionRowBuilder()
        .addComponents(
          new ButtonBuilder()
            .setCustomId('help_moderation')
            .setLabel('🔨 Moderación')
            .setStyle(ButtonStyle.Secondary),
          new ButtonBuilder()
            .setCustomId('help_roles')
            .setLabel('🏷️ Roles')
            .setStyle(ButtonStyle.Secondary),
          new ButtonBuilder()
            .setCustomId('help_home')
            .setLabel('🏠 Inicio')
            .setStyle(ButtonStyle.Primary)
        );
    };

    // Enviar mensaje inicial
    const mainEmbed = createCategoryEmbed(categories.home);
    const mainMessage = await message.reply({
      embeds: [mainEmbed],
      components: [createButtons(), createButtons2()]
    });

    // Crear collector para botones
    const filter = (interaction) => interaction.user.id === message.author.id;
    const collector = mainMessage.createMessageComponentCollector({ filter, time: 300000 }); // 5 minutos

    collector.on('collect', async (interaction) => {
      const customId = interaction.customId;
      const categoryKey = customId.replace('help_', '');

      if (categories[categoryKey]) {
        const categoryEmbed = createCategoryEmbed(categories[categoryKey]);
        await interaction.update({
          embeds: [categoryEmbed],
          components: [createButtons(), createButtons2()]
        });
      }
    });

    collector.on('end', () => {
      mainMessage.edit({ components: [] }).catch(() => {});
    });
  },
};
