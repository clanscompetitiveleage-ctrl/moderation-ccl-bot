const { SlashCommandBuilder, EmbedBuilder, PermissionFlagsBits, ButtonBuilder, ActionRowBuilder, ButtonStyle } = require('discord.js');
const Staff = require('../database/models/Staff');
const { updateLOABoard } = require('../utils/loaBoard');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('loa-admin')
    .setDescription('Admin-only Leave of Absence management')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addSubcommand(subcommand =>
      subcommand
        .setName('approve')
        .setDescription('Approve a staff member\'s LOA request')
        .addUserOption(option =>
          option.setName('staff_member')
            .setDescription('Staff member to approve LOA for')
            .setRequired(true)
        )
        .addStringOption(option =>
          option.setName('notes')
            .setDescription('Additional notes')
            .setRequired(false)
        )
    )
    .addSubcommand(subcommand =>
      subcommand
        .setName('reject')
        .setDescription('Reject a staff member\'s LOA request')
        .addUserOption(option =>
          option.setName('staff_member')
            .setDescription('Staff member to reject LOA for')
            .setRequired(true)
        )
        .addStringOption(option =>
          option.setName('reason')
            .setDescription('Reason for rejection')
            .setRequired(true)
        )
    )
    .addSubcommand(subcommand =>
      subcommand
        .setName('end')
        .setDescription('End a staff member\'s LOA early')
        .addUserOption(option =>
          option.setName('staff_member')
            .setDescription('Staff member to end LOA for')
            .setRequired(true)
        )
        .addStringOption(option =>
          option.setName('reason')
            .setDescription('Reason for early ending')
            .setRequired(false)
        )
    )
    .addSubcommand(subcommand =>
      subcommand
        .setName('force')
        .setDescription('Force a staff member into LOA')
        .addUserOption(option =>
          option.setName('staff_member')
            .setDescription('Staff member to force into LOA')
            .setRequired(true)
        )
        .addNumberOption(option =>
          option.setName('days')
            .setDescription('Number of days for LOA')
            .setRequired(true)
            .setMinValue(1)
            .setMaxValue(90)
        )
        .addStringOption(option =>
          option.setName('reason')
            .setDescription('Reason for forced LOA')
            .setRequired(true)
            .setMaxLength(500)
        )
    )
    .addSubcommand(subcommand =>
      subcommand
        .setName('remove')
        .setDescription('Forcefully remove a staff member from LOA')
        .addUserOption(option =>
          option.setName('staff_member')
            .setDescription('Staff member to remove from LOA')
            .setRequired(true)
        )
        .addStringOption(option =>
          option.setName('reason')
            .setDescription('Reason for forced removal')
            .setRequired(false)
        )
    ),

  execute: async (interaction, client) => {
    try {
      const subcommand = interaction.options.getSubcommand();

      if (subcommand === 'approve') {
        await handleLOAApprove(interaction);
      } else if (subcommand === 'reject') {
        await handleLOAReject(interaction);
      } else if (subcommand === 'end') {
        await handleLOAEnd(interaction);
      } else if (subcommand === 'force') {
        await handleLOAForce(interaction);
      } else if (subcommand === 'remove') {
        await handleLOARemove(interaction);
      }
    } catch (error) {
      console.error('Error in loa-admin command:', error);
      await interaction.reply({
        content: '❌ An error occurred. Check bot logs.',
        ephemeral: true
      }).catch(() => {});
    }
  }
};

// Handler: Approve LOA
async function handleLOAApprove(interaction) {
  try {
    await interaction.deferReply({ ephemeral: true });

    const staffMember = interaction.options.getUser('staff_member');
    const notes = interaction.options.getString('notes') || '';
    const guildId = interaction.guildId;
    const approvedBy = interaction.user.id;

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

    if (staffRecord.loa.active) {
      return interaction.editReply({
        content: `❌ ${staffMember.username} already has an active LOA.`,
        ephemeral: true
      });
    }

    // Calculate default 14 days if not set
    const loaStartDate = new Date();
    const loaEndDate = new Date(loaStartDate.getTime() + 14 * 24 * 60 * 60 * 1000);

    // Get guild member to manage roles
    const member = await interaction.guild.members.fetch(staffMember.id).catch(() => null);
    
    if (!member) {
      return interaction.editReply({
        content: `❌ Could not find ${staffMember.username} in the guild.`,
        ephemeral: true
      });
    }

    // Fetch all staff roles to remove
    const staffRoleId = process.env.STAFF_ROLE_ID;
    const loaRoleId = process.env.LOA_ROLE_ID;
    
    // Remove all staff-related roles (staff, helper, trial mod, senior mod, etc.)
    const rolesToRemove = member.roles.cache.filter(role => {
      const roleName = role.name.toLowerCase();
      return roleName.includes('staff') || 
             roleName.includes('helper') || 
             roleName.includes('trial') || 
             roleName.includes('mod') ||
             roleName.includes('moderator') ||
             role.id === staffRoleId;
    });

    // Save the roles being removed for later restoration
    const removedRoleIds = rolesToRemove.map(r => r.id);
    
    // Remove roles
    try {
      for (const [, role] of rolesToRemove) {
        await member.roles.remove(role);
      }
      console.log(`✅ Removed ${removedRoleIds.length} roles from ${staffMember.username}`);
    } catch (error) {
      console.error(`❌ Error removing roles: ${error.message}`);
    }

    // Add LOA role
    if (loaRoleId) {
      try {
        await member.roles.add(loaRoleId);
        console.log(`✅ Added LOA role to ${staffMember.username}`);
      } catch (error) {
        console.error(`❌ Error adding LOA role: ${error.message}`);
      }
    }

    // Set LOA in database
    staffRecord.setLOA({
      type: 'vacation',
      startDate: loaStartDate,
      endDate: loaEndDate,
      approvedBy: approvedBy,
      notes: notes
    });
    
    // Store removed roles for restoration later
    staffRecord.loa.removedRoles = removedRoleIds;
    
    await staffRecord.save();

    // Send approval embed
    const approvalEmbed = new EmbedBuilder()
      .setColor('#00FF00')
      .setTitle('✅ LOA Approved')
      .setDescription(`${staffMember.username}'s LOA has been approved`)
      .addFields(
        { name: '👤 Staff Member', value: `${staffMember} (\`${staffMember.id}\`)`, inline: false },
        { name: '📅 Start Date', value: `<t:${Math.floor(loaStartDate.getTime() / 1000)}:D>`, inline: true },
        { name: '📅 End Date', value: `<t:${Math.floor(loaEndDate.getTime() / 1000)}:D>`, inline: true },
        { name: '⏳ Duration', value: `14 days`, inline: true },
        { name: '👨‍⚖️ Approved By', value: `${interaction.user} (\`${approvedBy}\`)`, inline: true },
        { name: '🎭 Roles Removed', value: `${removedRoleIds.length} staff role(s)`, inline: true },
        { name: '📝 Notes', value: notes || 'None', inline: false }
      )
      .setTimestamp();

    await interaction.editReply({ embeds: [approvalEmbed] });

    // ✅ SEND LOG TO AUDIT CHANNEL
    const auditChannelId = process.env.AUDIT_CHANNEL_ID;
    if (auditChannelId) {
      const auditChannel = interaction.guild.channels.cache.get(auditChannelId);
      if (auditChannel) {
        try {
          const logEmbed = new EmbedBuilder()
            .setColor('#00FF00')
            .setTitle('✅ LOA Approved')
            .setDescription(`A staff member's LOA request has been approved`)
            .addFields(
              { name: '👤 Staff Member', value: `${staffMember} (\`${staffMember.id}\`)`, inline: false },
              { name: '📅 Start Date', value: `<t:${Math.floor(loaStartDate.getTime() / 1000)}:D>`, inline: true },
              { name: '📅 End Date', value: `<t:${Math.floor(loaEndDate.getTime() / 1000)}:D>`, inline: true },
              { name: '🎭 Roles Removed', value: `${removedRoleIds.length} role(s)`, inline: true },
              { name: '👨‍⚖️ Approved By', value: `${interaction.user} (\`${approvedBy}\`)`, inline: true },
              { name: '📝 Notes', value: notes || 'None', inline: false }
            )
            .setFooter({ text: `Case ID: ${staffRecord._id}` })
            .setTimestamp();
          
          await auditChannel.send({ embeds: [logEmbed] });
        } catch (error) {
          console.error('Error sending LOA approval log:', error.message);
        }
      }
    }

    // Notify staff member
    try {
      await staffMember.send({
        embeds: [new EmbedBuilder()
          .setColor('#00FF00')
          .setTitle('✅ Your LOA Has Been Approved')
          .setDescription(`Your Leave of Absence has been approved in ${interaction.guild.name}`)
          .addFields(
            { name: '📅 Start Date', value: `<t:${Math.floor(loaStartDate.getTime() / 1000)}:D>`, inline: true },
            { name: '📅 End Date', value: `<t:${Math.floor(loaEndDate.getTime() / 1000)}:D>`, inline: true },
            { name: '🎭 Note', value: 'Your staff roles have been temporarily removed. They will be restored when your LOA ends.', inline: false },
            { name: '💬 Notes', value: notes || 'None', inline: false }
          )
          .setTimestamp()]
      });
    } catch (e) {
      console.log(`⚠️ Could not DM ${staffMember.username} about LOA approval`);
    }

    console.log(`✅ LOA approved for ${staffMember.username} - Removed ${removedRoleIds.length} roles`);

    // ✅ Update LOA board with active LOAs
    const loaChannelId = process.env.LOA_APPROVAL_CHANNEL_ID;
    if (loaChannelId) {
      updateLOABoard(interaction.guild, loaChannelId).catch(err => {
        console.error('Error updating LOA board:', err.message);
      });
    }

  } catch (error) {
    console.error('Error approving LOA:', error);
    await interaction.editReply({
      content: '❌ Error approving LOA.',
      ephemeral: true
    });
  }
}

// Handler: Reject LOA
async function handleLOAReject(interaction) {
  try {
    await interaction.deferReply({ ephemeral: true });

    const staffMember = interaction.options.getUser('staff_member');
    const rejectionReason = interaction.options.getString('reason');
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

    // Send rejection embed
    const rejectionEmbed = new EmbedBuilder()
      .setColor('#FF6B6B')
      .setTitle('❌ LOA Rejected')
      .setDescription(`${staffMember.username}'s LOA request has been rejected`)
      .addFields(
        { name: '👤 Staff Member', value: `${staffMember} (\`${staffMember.id}\`)`, inline: false },
        { name: '📋 Reason', value: `\`\`\`${rejectionReason}\`\`\``, inline: false },
        { name: '👨‍⚖️ Rejected By', value: `${interaction.user} (\`${interaction.user.id}\`)`, inline: true }
      )
      .setTimestamp();

    await interaction.editReply({ embeds: [rejectionEmbed] });

    // ✅ SEND LOG TO AUDIT CHANNEL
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
              { name: '👤 Staff Member', value: `${staffMember} (\`${staffMember.id}\`)`, inline: false },
              { name: '📋 Reason', value: `\`\`\`${rejectionReason}\`\`\``, inline: false },
              { name: '👨‍⚖️ Rejected By', value: `${interaction.user} (\`${interaction.user.id}\`)`, inline: true }
            )
            .setFooter({ text: `Case ID: ${staffRecord._id}` })
            .setTimestamp();
          
          await auditChannel.send({ embeds: [logEmbed] });
        } catch (error) {
          console.error('Error sending LOA rejection log:', error.message);
        }
      }
    }

    // Notify staff member
    try {
      await staffMember.send({
        embeds: [new EmbedBuilder()
          .setColor('#FF6B6B')
          .setTitle('❌ Your LOA Request Was Rejected')
          .setDescription(`Your Leave of Absence request in ${interaction.guild.name} has been rejected`)
          .addFields(
            { name: '📋 Reason', value: `\`\`\`${rejectionReason}\`\`\``, inline: false }
          )
          .setTimestamp()]
      });
    } catch (e) {
      console.log(`⚠️ Could not DM ${staffMember.username} about LOA rejection`);
    }

    console.log(`❌ LOA rejected for ${staffMember.username}: ${rejectionReason}`);

  } catch (error) {
    console.error('Error rejecting LOA:', error);
    await interaction.editReply({
      content: '❌ Error rejecting LOA.',
      ephemeral: true
    });
  }
}

// Handler: End LOA
async function handleLOAEnd(interaction) {
  try {
    await interaction.deferReply({ ephemeral: true });

    const staffMember = interaction.options.getUser('staff_member');
    const reason = interaction.options.getString('reason') || 'No reason provided';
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

    if (!staffRecord.loa.active) {
      return interaction.editReply({
        content: `❌ ${staffMember.username} does not have an active LOA.`,
        ephemeral: true
      });
    }

    // Get member to restore roles
    const member = await interaction.guild.members.fetch(staffMember.id).catch(() => null);
    
    if (member) {
      // Remove LOA role
      const loaRoleId = process.env.LOA_ROLE_ID;
      if (loaRoleId) {
        try {
          await member.roles.remove(loaRoleId);
          console.log(`✅ Removed LOA role from ${staffMember.username}`);
        } catch (error) {
          console.error(`❌ Error removing LOA role: ${error.message}`);
        }
      }

      // Restore removed roles
      if (staffRecord.loa.removedRoles && staffRecord.loa.removedRoles.length > 0) {
        try {
          for (const roleId of staffRecord.loa.removedRoles) {
            await member.roles.add(roleId).catch(() => {
              // Role may have been deleted
              console.warn(`⚠️ Could not restore role ${roleId} - may have been deleted`);
            });
          }
          console.log(`✅ Restored ${staffRecord.loa.removedRoles.length} roles to ${staffMember.username}`);
        } catch (error) {
          console.error(`❌ Error restoring roles: ${error.message}`);
        }
      }
    }

    // Remove LOA from database
    staffRecord.removeLOA();
    await staffRecord.save();

    const endEmbed = new EmbedBuilder()
      .setColor('#00FF00')
      .setTitle('✅ LOA Ended')
      .setDescription(`${staffMember.username}'s LOA has been ended`)
      .addFields(
        { name: '👤 Staff Member', value: `${staffMember} (\`${staffMember.id}\`)`, inline: false },
        { name: '📋 Reason', value: `\`\`\`${reason}\`\`\``, inline: false },
        { name: '👨‍⚖️ Ended By', value: `${interaction.user} (\`${interaction.user.id}\`)`, inline: true },
        { name: '🎭 Action', value: `Roles restored (${staffRecord.loa.removedRoles?.length || 0})`, inline: true }
      )
      .setTimestamp();

    await interaction.editReply({ embeds: [endEmbed] });

    // ✅ SEND LOG TO AUDIT CHANNEL
    const auditChannelId = process.env.AUDIT_CHANNEL_ID;
    if (auditChannelId) {
      const auditChannel = interaction.guild.channels.cache.get(auditChannelId);
      if (auditChannel) {
        try {
          const logEmbed = new EmbedBuilder()
            .setColor('#00FF00')
            .setTitle('✅ LOA Ended')
            .setDescription(`A staff member's LOA has been ended`)
            .addFields(
              { name: '👤 Staff Member', value: `${staffMember} (\`${staffMember.id}\`)`, inline: false },
              { name: '📋 Reason', value: `\`\`\`${reason}\`\`\``, inline: false },
              { name: '🎭 Roles Restored', value: `${staffRecord.loa.removedRoles?.length || 0} role(s)`, inline: true },
              { name: '👨‍⚖️ Ended By', value: `${interaction.user} (\`${interaction.user.id}\`)`, inline: true }
            )
            .setFooter({ text: `Case ID: ${staffRecord._id}` })
            .setTimestamp();
          
          await auditChannel.send({ embeds: [logEmbed] });
        } catch (error) {
          console.error('Error sending LOA end log:', error.message);
        }
      }
    }

    // Notify staff member
    try {
      await staffMember.send({
        embeds: [new EmbedBuilder()
          .setColor('#00FF00')
          .setTitle('✅ Your LOA Has Ended')
          .setDescription(`Your Leave of Absence in ${interaction.guild.name} has been ended. Welcome back!`)
          .addFields(
            { name: '🎭 Note', value: 'Your staff roles have been restored. You are now back in the staff team!', inline: false },
            { name: '📋 Reason', value: `\`\`\`${reason}\`\`\``, inline: false }
          )
          .setTimestamp()]
      });
    } catch (e) {
      console.log(`⚠️ Could not DM ${staffMember.username} about LOA ending`);
    }

    console.log(`✅ LOA ended for ${staffMember.username}`);

    // ✅ Update LOA board with active LOAs (or remove if none left)
    const loaChannelId = process.env.LOA_APPROVAL_CHANNEL_ID;
    if (loaChannelId) {
      updateLOABoard(interaction.guild, loaChannelId).catch(err => {
        console.error('Error updating LOA board:', err.message);
      });
    }

  } catch (error) {
    console.error('Error ending LOA:', error);
    await interaction.editReply({
      content: '❌ Error ending LOA.',
      ephemeral: true
    });
  }
}

// Handler: Force LOA
async function handleLOAForce(interaction) {
  try {
    await interaction.deferReply({ ephemeral: true });

    const staffMember = interaction.options.getUser('staff_member');
    const days = interaction.options.getNumber('days');
    const reason = interaction.options.getString('reason');
    const guildId = interaction.guildId;
    const forcedBy = interaction.user.id;

    // Get member object
    const member = await interaction.guild.members.fetch(staffMember.id).catch(() => null);
    
    if (!member) {
      return interaction.editReply({
        content: `❌ Could not find ${staffMember.username} in the guild.`,
        ephemeral: true
      });
    }

    // Verify they have staff role
    const staffRoleId = process.env.STAFF_ROLE_ID;
    if (!member.roles.cache.has(staffRoleId)) {
      return interaction.editReply({
        content: `❌ ${staffMember.username} does not have the staff role.`,
        ephemeral: true
      });
    }

    // Find or create staff record
    let staffRecord = await Staff.findOne({
      discordId: staffMember.id,
      guildId: guildId
    });

    if (!staffRecord) {
      staffRecord = new Staff({
        discordId: staffMember.id,
        guildId: guildId,
        discordUsername: staffMember.username,
        discordDisplayName: staffMember.displayName,
        staffRole: 'helper'
      });
    }

    if (staffRecord.loa.active) {
      return interaction.editReply({
        content: `❌ ${staffMember.username} already has an active LOA.`,
        ephemeral: true
      });
    }

    // Calculate LOA dates
    const loaStartDate = new Date();
    const loaEndDate = new Date(loaStartDate.getTime() + days * 24 * 60 * 60 * 1000);

    // Remove staff roles
    const rolesToRemove = member.roles.cache.filter(role => {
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
        await member.roles.remove(role);
      }
    } catch (error) {
      console.error(`❌ Error removing roles: ${error.message}`);
    }

    // Add LOA role
    const loaRoleId = process.env.LOA_ROLE_ID;
    if (loaRoleId) {
      try {
        await member.roles.add(loaRoleId);
      } catch (error) {
        console.error(`❌ Error adding LOA role: ${error.message}`);
      }
    }

    // Set LOA in database
    staffRecord.setLOA({
      type: 'other',
      startDate: loaStartDate,
      endDate: loaEndDate,
      reason: `FORCED LOA: ${reason}`,
      approvedBy: forcedBy
    });
    
    staffRecord.loa.removedRoles = removedRoleIds;
    await staffRecord.save();

    // Send force LOA embed
    const forceEmbed = new EmbedBuilder()
      .setColor('#FF6B6B')
      .setTitle('⚠️ Forced LOA Activated')
      .setDescription(`${staffMember.username} has been forcefully placed on LOA`)
      .addFields(
        { name: '👤 Staff Member', value: `${staffMember} (\`${staffMember.id}\`)`, inline: false },
        { name: '📅 Start Date', value: `<t:${Math.floor(loaStartDate.getTime() / 1000)}:D>`, inline: true },
        { name: '📅 End Date', value: `<t:${Math.floor(loaEndDate.getTime() / 1000)}:D>`, inline: true },
        { name: '⏱️ Duration', value: `${days} days`, inline: true },
        { name: '🎭 Roles Removed', value: `${removedRoleIds.length} staff role(s)`, inline: true },
        { name: '📋 Reason', value: `\`\`\`${reason}\`\`\``, inline: false },
        { name: '👨‍⚖️ Forced By', value: `${interaction.user} (\`${forcedBy}\`)`, inline: true }
      )
      .setTimestamp();

    await interaction.editReply({ embeds: [forceEmbed] });

    // ✅ SEND LOG TO AUDIT CHANNEL
    const auditChannelId = process.env.AUDIT_CHANNEL_ID;
    if (auditChannelId) {
      const auditChannel = interaction.guild.channels.cache.get(auditChannelId);
      if (auditChannel) {
        try {
          const logEmbed = new EmbedBuilder()
            .setColor('#FF6B6B')
            .setTitle('⚠️ Forced LOA Activated')
            .setDescription(`A staff member has been forcefully placed on LOA`)
            .addFields(
              { name: '👤 Staff Member', value: `${staffMember} (\`${staffMember.id}\`)`, inline: false },
              { name: '📅 Start Date', value: `<t:${Math.floor(loaStartDate.getTime() / 1000)}:D>`, inline: true },
              { name: '📅 End Date', value: `<t:${Math.floor(loaEndDate.getTime() / 1000)}:D>`, inline: true },
              { name: '⏱️ Duration', value: `${days} days`, inline: true },
              { name: '🎭 Roles Removed', value: `${removedRoleIds.length} role(s)`, inline: true },
              { name: '📋 Reason', value: `\`\`\`${reason}\`\`\``, inline: false },
              { name: '👨‍⚖️ Forced By', value: `${interaction.user} (\`${forcedBy}\`)`, inline: true }
            )
            .setFooter({ text: `Case ID: ${staffRecord._id}` })
            .setTimestamp();
          
          await auditChannel.send({ embeds: [logEmbed] });
        } catch (error) {
          console.error('Error sending forced LOA log:', error.message);
        }
      }
    }

    // Notify staff member
    try {
      await staffMember.send({
        embeds: [new EmbedBuilder()
          .setColor('#FF6B6B')
          .setTitle('⚠️ Forced LOA Activated')
          .setDescription(`You have been forcefully placed on LOA in ${interaction.guild.name}`)
          .addFields(
            { name: '📅 Start Date', value: `<t:${Math.floor(loaStartDate.getTime() / 1000)}:D>`, inline: true },
            { name: '📅 End Date', value: `<t:${Math.floor(loaEndDate.getTime() / 1000)}:D>`, inline: true },
            { name: '📋 Reason', value: `\`\`\`${reason}\`\`\``, inline: false },
            { name: '⚠️ Note', value: 'Your staff roles have been removed. They will be restored when your LOA ends.', inline: false }
          )
          .setTimestamp()]
      });
    } catch (e) {
      console.log(`⚠️ Could not DM ${staffMember.username} about forced LOA`);
    }

    console.log(`⚠️ Forced LOA activated for ${staffMember.username}: ${reason}`);

  } catch (error) {
    console.error('Error forcing LOA:', error);
    await interaction.editReply({
      content: '❌ Error forcing LOA.',
      ephemeral: true
    });
  }
}

// Handler: Remove LOA Forcefully
async function handleLOARemove(interaction) {
  try {
    await interaction.deferReply({ ephemeral: true });

    const staffMember = interaction.options.getUser('staff_member');
    const reason = interaction.options.getString('reason') || 'No reason provided';
    const guildId = interaction.guildId;
    const removedBy = interaction.user.id;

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

    if (!staffRecord.loa.active) {
      return interaction.editReply({
        content: `❌ ${staffMember.username} does not have an active LOA to remove.`,
        ephemeral: true
      });
    }

    // Get member to restore roles
    const member = await interaction.guild.members.fetch(staffMember.id).catch(() => null);
    
    if (member) {
      // Remove LOA role
      const loaRoleId = process.env.LOA_ROLE_ID;
      if (loaRoleId) {
        try {
          await member.roles.remove(loaRoleId);
        } catch (error) {
          console.error(`❌ Error removing LOA role: ${error.message}`);
        }
      }

      // Restore removed roles
      if (staffRecord.loa.removedRoles && staffRecord.loa.removedRoles.length > 0) {
        try {
          for (const roleId of staffRecord.loa.removedRoles) {
            await member.roles.add(roleId).catch(() => {
              console.warn(`⚠️ Could not restore role ${roleId}`);
            });
          }
        } catch (error) {
          console.error(`❌ Error restoring roles: ${error.message}`);
        }
      }
    }

    // Remove LOA from database
    const previousEndDate = staffRecord.loa.endDate;
    staffRecord.removeLOA();
    await staffRecord.save();

    const removeEmbed = new EmbedBuilder()
      .setColor('#FF9900')
      .setTitle('⚠️ LOA Forcefully Removed')
      .setDescription(`${staffMember.username}'s LOA has been forcefully removed`)
      .addFields(
        { name: '👤 Staff Member', value: `${staffMember} (\`${staffMember.id}\`)`, inline: false },
        { name: '📅 Original End Date', value: `<t:${Math.floor(new Date(previousEndDate).getTime() / 1000)}:D>`, inline: true },
        { name: '🎭 Roles Restored', value: `${staffRecord.loa.removedRoles?.length || 0} role(s)`, inline: true },
        { name: '📋 Reason', value: `\`\`\`${reason}\`\`\``, inline: false },
        { name: '👨‍⚖️ Removed By', value: `${interaction.user} (\`${removedBy}\`)`, inline: true }
      )
      .setTimestamp();

    await interaction.editReply({ embeds: [removeEmbed] });

    // ✅ SEND LOG TO AUDIT CHANNEL
    const auditChannelId = process.env.AUDIT_CHANNEL_ID;
    if (auditChannelId) {
      const auditChannel = interaction.guild.channels.cache.get(auditChannelId);
      if (auditChannel) {
        try {
          const logEmbed = new EmbedBuilder()
            .setColor('#FF9900')
            .setTitle('⚠️ LOA Forcefully Removed')
            .setDescription(`A staff member's LOA has been forcefully removed`)
            .addFields(
              { name: '👤 Staff Member', value: `${staffMember} (\`${staffMember.id}\`)`, inline: false },
              { name: '📅 Original End Date', value: `<t:${Math.floor(new Date(previousEndDate).getTime() / 1000)}:D>`, inline: true },
              { name: '🎭 Roles Restored', value: `${staffRecord.loa.removedRoles?.length || 0} role(s)`, inline: true },
              { name: '📋 Reason', value: `\`\`\`${reason}\`\`\``, inline: false },
              { name: '👨‍⚖️ Removed By', value: `${interaction.user} (\`${removedBy}\`)`, inline: true }
            )
            .setFooter({ text: `Case ID: ${staffRecord._id}` })
            .setTimestamp();
          
          await auditChannel.send({ embeds: [logEmbed] });
        } catch (error) {
          console.error('Error sending LOA removal log:', error.message);
        }
      }
    }

    // Notify staff member
    try {
      await staffMember.send({
        embeds: [new EmbedBuilder()
          .setColor('#FF9900')
          .setTitle('⚠️ Your LOA Has Been Forcefully Removed')
          .setDescription(`Your Leave of Absence in ${interaction.guild.name} has been terminated by an admin`)
          .addFields(
            { name: '📋 Reason', value: `\`\`\`${reason}\`\`\``, inline: false },
            { name: '🎭 Note', value: 'Your staff roles have been immediately restored. You are back in the staff team.', inline: false }
          )
          .setTimestamp()]
      });
    } catch (e) {
      console.log(`⚠️ Could not DM ${staffMember.username} about LOA removal`);
    }

    console.log(`⚠️ LOA forcefully removed for ${staffMember.username}: ${reason}`);

  } catch (error) {
    console.error('Error removing LOA:', error);
    await interaction.editReply({
      content: '❌ Error removing LOA.',
      ephemeral: true
    });
  }
}
