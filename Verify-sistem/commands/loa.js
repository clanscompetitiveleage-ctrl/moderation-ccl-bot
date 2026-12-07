const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, ButtonBuilder, ActionRowBuilder, ButtonStyle } = require('discord.js');
const Staff = require('../database/models/Staff');
const { updateLOABoard } = require('../utils/loaBoard');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('loa')
    .setDescription('Manage Leave of Absence (LOA) for staff')
    .addSubcommand(subcommand =>
      subcommand
        .setName('request')
        .setDescription('Request a Leave of Absence (staff member)')
        .addStringOption(option =>
          option.setName('type')
            .setDescription('Type of LOA')
            .setRequired(true)
            .addChoices(
              { name: '🏖️ Vacation', value: 'vacation' },
              { name: '💔 Personal', value: 'personal' },
              { name: '🏥 Medical', value: 'medical' },
              { name: '📝 Other', value: 'other' }
            )
        )
        .addNumberOption(option =>
          option.setName('days')
            .setDescription('Number of days for LOA (1-90)')
            .setRequired(true)
            .setMinValue(1)
            .setMaxValue(90)
        )
        .addStringOption(option =>
          option.setName('reason')
            .setDescription('Reason for LOA')
            .setRequired(false)
            .setMaxLength(500)
        )
    )
    .addSubcommand(subcommand =>
      subcommand
        .setName('status')
        .setDescription('Check LOA status of a staff member')
        .addUserOption(option =>
          option.setName('staff_member')
            .setDescription('Staff member to check')
            .setRequired(false)
        )
    ),

  execute: async (interaction, client) => {
    try {
      const subcommand = interaction.options.getSubcommand();

      if (subcommand === 'request') {
        await handleLOARequest(interaction);
      } else if (subcommand === 'status') {
        await handleLOAStatus(interaction);
      }
    } catch (error) {
      console.error('Error in loa command:', error);
      await interaction.reply({
        content: '❌ An error occurred. Check bot logs.',
        ephemeral: true
      }).catch(() => {});
    }
  }
};

// Handler: Request LOA
async function handleLOARequest(interaction) {
  try {
    await interaction.deferReply({ ephemeral: true });

    const loaType = interaction.options.getString('type');
    const days = interaction.options.getNumber('days');
    const reason = interaction.options.getString('reason') || 'Not specified';
    const staffId = interaction.user.id;
    const guildId = interaction.guildId;
    const member = await interaction.guild.members.fetch(staffId);

    // Check if user has staff role
    const staffRoleId = process.env.STAFF_ROLE_ID;
    if (!member.roles.cache.has(staffRoleId)) {
      return interaction.editReply({
        content: '❌ You do not have the staff role. Only staff members can request LOA.',
        ephemeral: true
      });
    }

    // Find staff record or auto-register
    let staffRecord = await Staff.findOne({
      discordId: staffId,
      guildId: guildId
    });

    if (!staffRecord) {
      // Auto-register staff member if they have the staff role
      staffRecord = new Staff({
        discordId: staffId,
        guildId: guildId,
        discordUsername: interaction.user.username,
        discordDisplayName: interaction.user.displayName,
        staffRole: 'helper'
      });
      await staffRecord.save();
      console.log(`✅ Auto-registered ${interaction.user.username} as staff member`);
    }

    if (staffRecord.loa.active) {
      return interaction.editReply({
        content: '❌ You already have an active LOA. Please wait until it ends or contact an admin.',
        ephemeral: true
      });
    }

    if (staffRecord.status === 'suspended') {
      return interaction.editReply({
        content: '❌ You cannot request LOA while suspended. Contact an admin.',
        ephemeral: true
      });
    }

    // Calculate end date
    const startDate = new Date();
    const endDate = new Date(startDate.getTime() + days * 24 * 60 * 60 * 1000);
    const approvalChannelId = process.env.LOA_APPROVAL_CHANNEL_ID;

    // Prepare LOA request embed for admins
    const requestEmbed = new EmbedBuilder()
      .setColor('#FFB84D')
      .setTitle('📋 LOA Request - Pending Approval')
      .setDescription(`${interaction.user.username} has requested a Leave of Absence`)
      .addFields(
        { name: '👤 Staff Member', value: `${interaction.user} (\`${staffId}\`)`, inline: true },
        { name: '📍 Type', value: `${loaType === 'vacation' ? '🏖️' : loaType === 'personal' ? '💔' : loaType === 'medical' ? '🏥' : '📝'} ${loaType.toUpperCase()}`, inline: true },
        { name: '⏱️ Duration', value: `${days} day(s)`, inline: true },
        { name: '📅 Start Date', value: `<t:${Math.floor(startDate.getTime() / 1000)}:D>`, inline: true },
        { name: '📅 End Date', value: `<t:${Math.floor(endDate.getTime() / 1000)}:D>`, inline: true },
        { name: '💬 Reason', value: `\`\`\`${reason}\`\`\``, inline: false }
      )
      .setFooter({ text: 'Use buttons below to approve or reject' })
      .setTimestamp();

    // Send to approval channel (background)
    if (approvalChannelId) {
      const approvalChannel = interaction.guild.channels.cache.get(approvalChannelId);
      
      if (approvalChannel) {
        // Create approval buttons with custom IDs
        const approveBtn = new ButtonBuilder()
          .setCustomId(`loa_approve_${staffId}_${days}_${loaType}`)
          .setLabel('Approve')
          .setStyle(ButtonStyle.Success)
          .setEmoji('✅');

        const rejectBtn = new ButtonBuilder()
          .setCustomId(`loa_reject_${staffId}`)
          .setLabel('Reject')
          .setStyle(ButtonStyle.Danger)
          .setEmoji('❌');

        const row = new ActionRowBuilder().addComponents(approveBtn, rejectBtn);

        approvalChannel.send({ embeds: [requestEmbed], components: [row] })
          .then(() => console.log(`📋 LOA request sent to approval channel for ${interaction.user.username}`))
          .catch(err => console.error('Error sending LOA request to approval channel:', err.message));
      } else {
        console.warn(`⚠️ LOA approval channel not found: ${approvalChannelId}`);
      }
    }

    // Confirm to staff member
    const confirmEmbed = new EmbedBuilder()
      .setColor('#FFB84D')
      .setTitle('📋 LOA Request Submitted')
      .setDescription('Your LOA request has been submitted for admin approval')
      .addFields(
        { name: '📍 Type', value: `${loaType === 'vacation' ? '🏖️' : loaType === 'personal' ? '💔' : loaType === 'medical' ? '🏥' : '📝'} ${loaType.toUpperCase()}`, inline: true },
        { name: '⏱️ Duration', value: `${days} day(s)`, inline: true },
        { name: '📅 End Date', value: `<t:${Math.floor(endDate.getTime() / 1000)}:D>`, inline: true },
        { name: '⏳ Status', value: 'Pending approval from admins', inline: false }
      )
      .setFooter({ text: 'You will be notified once approved or rejected' })
      .setTimestamp();

    await interaction.editReply({ embeds: [confirmEmbed] });

    console.log(`📋 ${interaction.user.username} requested ${loaType} LOA for ${days} days`);

  } catch (error) {
    console.error('Error handling LOA request:', error);
    await interaction.editReply({
      content: '❌ Error processing LOA request.',
      ephemeral: true
    });
  }
}

// Handler: Check LOA Status
async function handleLOAStatus(interaction) {
  try {
    await interaction.deferReply({ ephemeral: true });

    const staffMember = interaction.options.getUser('staff_member') || interaction.user;
    const guildId = interaction.guildId;

    const staffRecord = await Staff.findOne({
      discordId: staffMember.id,
      guildId: guildId
    });

    if (!staffRecord) {
      return interaction.editReply({
        content: `❌ ${staffMember.username} is not registered as a staff member.`,
        ephemeral: true
      });
    }

    const statusEmbed = new EmbedBuilder()
      .setColor(staffRecord.loa.active ? '#FFB84D' : '#00FF00')
      .setTitle('📋 LOA Status')
      .setDescription(`${staffMember.username}'s Leave of Absence status`)
      .addFields(
        { name: '👤 Staff Member', value: `${staffMember} (\`${staffMember.id}\`)`, inline: true },
        { name: '📍 Status', value: staffRecord.loa.active ? '🟡 On Leave' : '🟢 Active', inline: true },
        { name: '⏳ Current Status', value: staffRecord.status === 'active' ? 'Active' : staffRecord.status === 'loa' ? 'On LOA' : staffRecord.status === 'suspended' ? 'Suspended' : 'Inactive', inline: true }
      );

    if (staffRecord.loa.active) {
      statusEmbed.addFields(
        { name: '📍 LOA Type', value: `${staffRecord.loa.type.toUpperCase()}`, inline: true },
        { name: '📅 Start Date', value: `<t:${Math.floor(staffRecord.loa.startDate.getTime() / 1000)}:D>`, inline: true },
        { name: '📅 End Date', value: `<t:${Math.floor(staffRecord.loa.endDate.getTime() / 1000)}:D>`, inline: true },
        { name: '💬 Reason', value: `\`\`\`${staffRecord.loa.reason}\`\`\``, inline: false }
      );
    }

    statusEmbed.setTimestamp();
    await interaction.editReply({ embeds: [statusEmbed] });

  } catch (error) {
    console.error('Error checking LOA status:', error);
    await interaction.editReply({
      content: '❌ Error checking LOA status.',
      ephemeral: true
    });
  }
}

// Export button handlers
module.exports.handleApproveButton = handleApproveButton;
module.exports.handleRejectButton = handleRejectButton;

// Button Handler: Approve LOA from button click
async function handleApproveButton(interaction, staffId, days, loaType) {
  try {
    await interaction.deferReply({ ephemeral: true });

    const guildId = interaction.guildId;
    const approvedBy = interaction.user.id;

    // Check if user is admin
    if (!interaction.member.permissions.has('Administrator')) {
      return interaction.editReply({
        content: '❌ Only administrators can approve LOA requests.',
        ephemeral: true
      });
    }

    const staffMember = await interaction.guild.members.fetch(staffId).catch(() => null);
    if (!staffMember) {
      return interaction.editReply({
        content: '❌ Staff member not found in guild.',
        ephemeral: true
      });
    }

    const staffRecord = await Staff.findOne({
      discordId: staffId,
      guildId: guildId
    });

    if (!staffRecord) {
      return interaction.editReply({
        content: '❌ Staff member not registered in database.',
        ephemeral: true
      });
    }

    if (staffRecord.loa.active) {
      return interaction.editReply({
        content: '❌ Staff member already has an active LOA.',
        ephemeral: true
      });
    }

    // Calculate LOA dates
    const loaStartDate = new Date();
    const loaEndDate = new Date(loaStartDate.getTime() + days * 24 * 60 * 60 * 1000);

    // Remove all staff-related roles
    const rolesToRemove = staffMember.roles.cache.filter(role => {
      const roleName = role.name.toLowerCase();
      return roleName.includes('staff') || 
             roleName.includes('helper') || 
             roleName.includes('trial') || 
             roleName.includes('mod') ||
             roleName.includes('moderator');
    });

    const removedRoleIds = rolesToRemove.map(r => r.id);

    // Remove roles
    try {
      for (const [, role] of rolesToRemove) {
        await staffMember.roles.remove(role);
      }
      console.log(`✅ Removed ${removedRoleIds.length} roles from ${staffMember.user.username}`);
    } catch (error) {
      console.error(`❌ Error removing roles: ${error.message}`);
    }

    // Add LOA role
    const loaRoleId = process.env.LOA_ROLE_ID;
    if (loaRoleId) {
      try {
        await staffMember.roles.add(loaRoleId);
        console.log(`✅ Added LOA role to ${staffMember.user.username}`);
      } catch (error) {
        console.error(`❌ Error adding LOA role: ${error.message}`);
      }
    }

    // Set LOA in database
    staffRecord.setLOA({
      type: loaType,
      startDate: loaStartDate,
      endDate: loaEndDate,
      approvedBy: approvedBy,
      notes: 'Approved via button'
    });

    staffRecord.loa.removedRoles = removedRoleIds;
    await staffRecord.save();

    // Send approval confirmation to admin (ephemeral)
    const approvalEmbed = new EmbedBuilder()
      .setColor('#00FF00')
      .setTitle('✅ LOA Approved')
      .setDescription(`${staffMember.user.username}'s LOA has been approved`)
      .addFields(
        { name: '👤 Staff Member', value: `${staffMember.user} (\`${staffId}\`)`, inline: false },
        { name: '📅 Start Date', value: `<t:${Math.floor(loaStartDate.getTime() / 1000)}:D>`, inline: true },
        { name: '📅 End Date', value: `<t:${Math.floor(loaEndDate.getTime() / 1000)}:D>`, inline: true },
        { name: '⏱️ Duration', value: `${days} days`, inline: true },
        { name: '👨‍⚖️ Approved By', value: `${interaction.user} (\`${approvedBy}\`)`, inline: true },
        { name: '🎭 Action Taken', value: `✅ LOA role assigned\n❌ Staff roles removed`, inline: false }
      )
      .setTimestamp();

    await interaction.editReply({ embeds: [approvalEmbed] });

    // ✅ DELETE the original approval message from the approval channel
    try {
      const approvalChannelId = process.env.LOA_APPROVAL_CHANNEL_ID;
      if (approvalChannelId) {
        const approvalChannel = interaction.guild.channels.cache.get(approvalChannelId);
        if (approvalChannel && interaction.message) {
          // Delete the message with the approval buttons
          await interaction.message.delete().catch(err => {
            console.warn('⚠️ Could not delete approval message:', err.message);
          });
          console.log(`🗑️ Deleted LOA approval message for ${staffMember.user.username}`);
        }
      }
    } catch (error) {
      console.warn('⚠️ Error deleting approval message:', error.message);
    }

    // Send log to audit channel
    const auditChannelId = process.env.AUDIT_CHANNEL_ID;
    if (auditChannelId) {
      const auditChannel = interaction.guild.channels.cache.get(auditChannelId);
      if (auditChannel) {
        try {
          const logEmbed = new EmbedBuilder()
            .setColor('#00FF00')
            .setTitle('✅ LOA Approved')
            .setDescription(`A staff member's LOA has been approved`)
            .addFields(
              { name: '👤 Staff Member', value: `${staffMember.user} (\`${staffId}\`)`, inline: false },
              { name: '📅 Start Date', value: `<t:${Math.floor(loaStartDate.getTime() / 1000)}:D>`, inline: true },
              { name: '📅 End Date', value: `<t:${Math.floor(loaEndDate.getTime() / 1000)}:D>`, inline: true },
              { name: '⏱️ Duration', value: `${days} days`, inline: true },
              { name: '🎭 Roles Removed', value: `${removedRoleIds.length} role(s)`, inline: true },
              { name: '👨‍⚖️ Approved By', value: `${interaction.user} (\`${approvedBy}\`)`, inline: true }
            )
            .setFooter({ text: `Case ID: ${staffRecord._id}` })
            .setTimestamp();

          await auditChannel.send({ embeds: [logEmbed] });
        } catch (error) {
          console.error('Error sending audit log:', error.message);
        }
      }
    }

    // Notify staff member
    try {
      await staffMember.user.send({
        embeds: [new EmbedBuilder()
          .setColor('#00FF00')
          .setTitle('✅ Your LOA Has Been Approved')
          .setDescription(`Your Leave of Absence has been approved in ${interaction.guild.name}`)
          .addFields(
            { name: '📅 Start Date', value: `<t:${Math.floor(loaStartDate.getTime() / 1000)}:D>`, inline: true },
            { name: '📅 End Date', value: `<t:${Math.floor(loaEndDate.getTime() / 1000)}:D>`, inline: true },
            { name: '🎭 Note', value: 'Your staff roles have been temporarily removed. They will be restored when your LOA ends.', inline: false },
            { name: '🔒 LOA Role', value: 'You now have the LOA role. You can still chat but with no staff permissions.', inline: false }
          )
          .setTimestamp()]
      });
    } catch (e) {
      console.log(`⚠️ Could not DM ${staffMember.user.username} about LOA approval`);
    }

    console.log(`✅ LOA approved for ${staffMember.user.username} via button - original message deleted`);

    // ✅ Update LOA board with active LOAs
    const loaChannelId = process.env.LOA_APPROVAL_CHANNEL_ID;
    if (loaChannelId) {
      updateLOABoard(interaction.guild, loaChannelId).catch(err => {
        console.error('Error updating LOA board:', err.message);
      });
    }

  } catch (error) {
    console.error('Error in handleApproveButton:', error);
    await interaction.editReply({
      content: '❌ Error approving LOA.',
      ephemeral: true
    }).catch(() => {});
  }
}

// Button Handler: Reject LOA from button click
async function handleRejectButton(interaction, staffId) {
  try {
    await interaction.deferReply({ ephemeral: true });

    const guildId = interaction.guildId;

    // Check if user is admin
    if (!interaction.member.permissions.has('Administrator')) {
      return interaction.editReply({
        content: '❌ Only administrators can reject LOA requests.',
        ephemeral: true
      });
    }

    const staffMember = await interaction.guild.members.fetch(staffId).catch(() => null);
    if (!staffMember) {
      return interaction.editReply({
        content: '❌ Staff member not found in guild.',
        ephemeral: true
      });
    }

    const staffRecord = await Staff.findOne({
      discordId: staffId,
      guildId: guildId
    });

    if (!staffRecord) {
      return interaction.editReply({
        content: '❌ Staff member not registered in database.',
        ephemeral: true
      });
    }

    // Send rejection embed to admin (ephemeral)
    const rejectionEmbed = new EmbedBuilder()
      .setColor('#FF6B6B')
      .setTitle('❌ LOA Rejected')
      .setDescription(`${staffMember.user.username}'s LOA request has been rejected`)
      .addFields(
        { name: '👤 Staff Member', value: `${staffMember.user} (\`${staffId}\`)`, inline: false },
        { name: '👨‍⚖️ Rejected By', value: `${interaction.user} (\`${interaction.user.id}\`)`, inline: true }
      )
      .setTimestamp();

    await interaction.editReply({ embeds: [rejectionEmbed] });

    // ✅ DELETE the original rejection message from the approval channel
    try {
      if (interaction.message) {
        await interaction.message.delete().catch(err => {
          console.warn('⚠️ Could not delete rejection message:', err.message);
        });
        console.log(`🗑️ Deleted LOA rejection message for ${staffMember.user.username}`);
      }
    } catch (error) {
      console.warn('⚠️ Error deleting rejection message:', error.message);
    }

    // Send log to audit channel
    const auditChannelId = process.env.AUDIT_CHANNEL_ID;
    if (auditChannelId) {
      const auditChannel = interaction.guild.channels.cache.get(auditChannelId);
      if (auditChannel) {
        try {
          const logEmbed = new EmbedBuilder()
            .setColor('#FF6B6B')
            .setTitle('❌ LOA Rejected')
            .setDescription(`A staff member's LOA request has been rejected`)
            .addFields(
              { name: '👤 Staff Member', value: `${staffMember.user} (\`${staffId}\`)`, inline: false },
              { name: '👨‍⚖️ Rejected By', value: `${interaction.user} (\`${interaction.user.id}\`)`, inline: true }
            )
            .setFooter({ text: `Case ID: ${staffRecord._id}` })
            .setTimestamp();

          await auditChannel.send({ embeds: [logEmbed] });
        } catch (error) {
          console.error('Error sending audit log:', error.message);
        }
      }
    }

    // Notify staff member
    try {
      await staffMember.user.send({
        embeds: [new EmbedBuilder()
          .setColor('#FF6B6B')
          .setTitle('❌ Your LOA Request Was Rejected')
          .setDescription(`Your Leave of Absence request in ${interaction.guild.name} has been rejected`)
          .addFields(
            { name: '📋 Note', value: 'You can submit another request after some time.', inline: false }
          )
          .setTimestamp()]
      });
    } catch (e) {
      console.log(`⚠️ Could not DM ${staffMember.user.username} about LOA rejection`);
    }

    console.log(`❌ LOA rejected for ${staffMember.user.username} via button - original message deleted`);

  } catch (error) {
    console.error('Error in handleRejectButton:', error);
    await interaction.editReply({
      content: '❌ Error rejecting LOA.',
      ephemeral: true
    }).catch(() => {});
  }
}
