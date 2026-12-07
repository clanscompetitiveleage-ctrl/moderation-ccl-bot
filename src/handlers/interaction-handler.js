/**
 * Interaction Handler
 * Centralized handler for all Discord interactions (slash commands, buttons, modals, etc.)
 */

const logger = require('../core/logger');

/**
 * Setup interaction handlers
 * @param {Client} client - Discord client
 * @param {Object} config - Configuration object
 */
function setupInteractionHandlers(client, config) {
  logger.info('Setting up interaction handlers...');

  client.on('interactionCreate', async (interaction) => {
    try {
      // Handle slash commands
      if (interaction.isChatInputCommand()) {
        await handleSlashCommand(interaction, client);
      }
      // Handle button interactions
      else if (interaction.isButton()) {
        await handleButton(interaction, client, config);
      }
      // Handle select menus (future use)
      else if (interaction.isStringSelectMenu()) {
        logger.debug('Select menu interaction received', {
          customId: interaction.customId,
        });
      }
      // Handle modals (future use)
      else if (interaction.isModalSubmit()) {
        logger.debug('Modal submission received', {
          customId: interaction.customId,
        });
      }
    } catch (error) {
      logger.error('Error handling interaction', {
        error: error.message,
        interactionType: interaction.constructor.name,
      });

      if (interaction.replied || interaction.deferred) {
        await interaction.followUp({
          content: '❌ An error occurred while processing your request',
          ephemeral: true,
        }).catch(err => logger.error('Failed to send error message', { error: err.message }));
      } else {
        await interaction.reply({
          content: '❌ An error occurred while processing your request',
          ephemeral: true,
        }).catch(err => logger.error('Failed to send error message', { error: err.message }));
      }
    }
  });

  logger.success('Interaction handlers configured');
}

/**
 * Handle slash command interactions
 * @param {Interaction} interaction - Slash command interaction
 * @param {Client} client - Discord client
 */
async function handleSlashCommand(interaction, client) {
  const command = client.commands.get(interaction.commandName);

  if (!command) {
    logger.warn('Slash command not found', { commandName: interaction.commandName });
    await interaction.reply({
      content: '❌ Command not found',
      ephemeral: true,
    }).catch(() => {});
    return;
  }

  try {
    logger.debug('Executing slash command', { commandName: interaction.commandName });
    await command.execute(interaction, client);
  } catch (error) {
    logger.error(`Error executing slash command ${interaction.commandName}`, {
      error: error.message,
      stack: error.stack,
    });

    if (interaction.replied || interaction.deferred) {
      await interaction.followUp({
        content: '❌ An error occurred while executing the command',
        ephemeral: true,
      }).catch(() => {});
    } else {
      await interaction.reply({
        content: '❌ An error occurred while executing the command',
        ephemeral: true,
      }).catch(() => {});
    }
  }
}

/**
 * Handle button interactions
 * @param {Interaction} interaction - Button interaction
 * @param {Client} client - Discord client
 * @param {Object} config - Configuration object
 */
async function handleButton(interaction, client, config) {
  const customId = interaction.customId;
  logger.debug('Button interaction received', { customId });

  try {
    // Handle LOA approval buttons
    if (customId.startsWith('loa_approve_')) {
      await handleLOAApprovalButton(interaction, client);
    }
    // Handle LOA rejection buttons
    else if (customId.startsWith('loa_reject_')) {
      await handleLOARejectButton(interaction, client);
    }
    // Handle verification buttons
    else if (customId.startsWith('verify_button_')) {
      await handleVerificationButton(interaction, config);
    }
    // Unknown button
    else {
      logger.warn('Unknown button interaction', { customId });
      await interaction.reply({
        content: '❌ This button is no longer available',
        ephemeral: true,
      }).catch(() => {});
    }
  } catch (error) {
    logger.error('Error handling button interaction', {
      error: error.message,
      customId,
    });

    if (!interaction.replied && !interaction.deferred) {
      await interaction.reply({
        content: '❌ An error occurred processing your request',
        ephemeral: true,
      }).catch(() => {});
    }
  }
}

/**
 * Handle LOA approval button
 * @param {Interaction} interaction - Button interaction
 * @param {Client} client - Discord client
 */
async function handleLOAApprovalButton(interaction, client) {
  const customId = interaction.customId;
  const parts = customId.split('_');
  const staffId = parts[2];
  const days = parseInt(parts[3], 10);
  const loaType = parts[4];

  logger.debug('Processing LOA approval', { staffId, days, loaType });

  const loaCommand = client.commands.get('loa');
  if (!loaCommand || !loaCommand.handleApproveButton) {
    await interaction.reply({
      content: '❌ LOA system is not available',
      ephemeral: true,
    }).catch(() => {});
    return;
  }

  await loaCommand.handleApproveButton(interaction, staffId, days, loaType);
}

/**
 * Handle LOA rejection button
 * @param {Interaction} interaction - Button interaction
 * @param {Client} client - Discord client
 */
async function handleLOARejectButton(interaction, client) {
  const customId = interaction.customId;
  const staffId = customId.split('_')[2];

  logger.debug('Processing LOA rejection', { staffId });

  const loaCommand = client.commands.get('loa');
  if (!loaCommand || !loaCommand.handleRejectButton) {
    await interaction.reply({
      content: '❌ LOA system is not available',
      ephemeral: true,
    }).catch(() => {});
    return;
  }

  await loaCommand.handleRejectButton(interaction, staffId);
}

/**
 * Handle verification button
 * @param {Interaction} interaction - Button interaction
 * @param {Object} config - Configuration object
 */
async function handleVerificationButton(interaction, config) {
  try {
    await interaction.deferReply({ ephemeral: true });

    const Verification = require('../../Verify-sistem/database/models/Verification');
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
      expiresAt: new Date(Date.now() + 15 * 60 * 1000),
    });
    await verification.save();

    const webUrl = config.web.url;
    const verificationUrl = `${webUrl}/verify?code=${code}&userId=${interaction.user.id}`;

    await interaction.editReply({
      content: `🔐 **Verification Link Generated**\n\n[Verify Your Account](${verificationUrl})\n\n⏱️ Link valid for 15 minutes`,
      ephemeral: true,
    });

    logger.debug('Verification link sent', {
      userId: interaction.user.id,
      username: interaction.user.username,
    });
  } catch (error) {
    logger.error('Error handling verification button', {
      error: error.message,
    });

    await interaction.editReply({
      content: `❌ Error generating verification link: ${error.message}`,
      ephemeral: true,
    }).catch(() => {});
  }
}

module.exports = {
  setupInteractionHandlers,
};
