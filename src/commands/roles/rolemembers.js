const { findRole } = require('../../utils/helpers');
const { EmbedBuilder } = require('discord.js');

module.exports = {
  name: 'rolemembers',
  moderatorOnly: false,
  execute: async (message, args) => {
    if (args.length === 0) {
      return message.reply('❌ Uso: `,rolemembers <rol o nombrerol>`');
    }

    const roleIdentifier = args.join(' ');

    try {
      const role = findRole(message.guild, roleIdentifier);
      if (!role) {
        return message.reply(`❌ Rol no encontrado: ${roleIdentifier}`);
      }

      // Get members without fetching (use cached members)
      const members = role.members
        .map(member => `${member.user.tag}`)
        .sort();
      
      const totalCount = members.length;

      if (totalCount === 0) {
        const embed = new EmbedBuilder()
          .setTitle(`📋 Miembros del rol: ${role.name}`)
          .setDescription('Este rol no tiene miembros')
          .setColor('#1D9BF0')
          .setFooter({ text: `Total: 0 miembros` })
          .setTimestamp();

        return message.reply({ embeds: [embed] });
      }

      // Dividir en chunks de ~1000 caracteres para no exceder el límite de Discord
      const MAX_FIELD_LENGTH = 1024;
      const fields = [];
      let currentField = '';

      for (let i = 0; i < members.length; i++) {
        const member = members[i];
        const line = `${i + 1}. ${member}\n`;

        if ((currentField + line).length > MAX_FIELD_LENGTH) {
          if (currentField) {
            fields.push(currentField);
          }
          currentField = line;
        } else {
          currentField += line;
        }
      }

      // Guardar el último campo
      if (currentField) {
        fields.push(currentField);
      }

      // Crear embeds (máximo 25 campos por embed)
      const finalEmbeds = [];
      let currentEmbed = new EmbedBuilder()
        .setTitle(`📋 Miembros del rol: ${role.name}`)
        .setDescription(`**Total: ${totalCount} miembros**`)
        .setColor(role.color || '#1D9BF0')
        .setThumbnail(message.guild.iconURL())
        .setTimestamp();

      let fieldIndex = 0;

      for (let i = 0; i < fields.length; i++) {
        currentEmbed.addFields({
          name: fieldIndex === 0 ? `Miembros (${totalCount})` : `Miembros (Cont.)`,
          value: fields[i],
          inline: false,
        });

        fieldIndex++;

        // Si hemos llegado a 25 campos, crear un nuevo embed
        if (fieldIndex >= 25 || i === fields.length - 1) {
          finalEmbeds.push(currentEmbed);
          if (i < fields.length - 1) {
            currentEmbed = new EmbedBuilder()
              .setTitle(`📋 Miembros del rol: ${role.name} (Continuación)`)
              .setColor(role.color || '#1D9BF0')
              .setThumbnail(message.guild.iconURL())
              .setTimestamp();
            fieldIndex = 0;
          }
        }
      }

      // Agregar números de página
      finalEmbeds.forEach((embed, index) => {
        if (finalEmbeds.length > 1) {
          embed.setFooter({
            text: `Página ${index + 1} de ${finalEmbeds.length} | Total: ${totalCount} miembros`,
          });
        } else {
          embed.setFooter({
            text: `Total: ${totalCount} miembros`,
          });
        }
      });

      // Enviar embeds
      for (const embed of finalEmbeds) {
        await message.reply({ embeds: [embed] });
      }
    } catch (error) {
      console.error('❌ Error en rolemembers:', error);
      message.reply('❌ Hubo un error al procesar el comando').catch(() => {});
    }
  },
};
