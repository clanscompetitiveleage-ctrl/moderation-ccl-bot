const { EmbedBuilder } = require('discord.js');

module.exports = {
  name: 'adminroles',
  moderatorOnly: false,
  execute: async (message, args) => {
    try {
      const guild = message.guild;
      
      // Obtener todos los roles del servidor
      const roles = guild.roles.cache.filter(role => role.permissions.has('Administrator'));

      if (roles.size === 0) {
        const embed = new EmbedBuilder()
          .setTitle('Roles con Permisos de Administrador')
          .setDescription('No hay roles con permisos de administrador en este servidor')
          .setColor('#FF6B6B')
          .setTimestamp();
        
        return message.reply({ embeds: [embed] });
      }

      // Crear embed con los roles
      const roleList = roles
        .sort((a, b) => b.position - a.position)
        .map((role, index) => `${index + 1}. ${role.toString()} (ID: ${role.id})`)
        .join('\n');

      const embed = new EmbedBuilder()
        .setTitle('Roles con Permisos de Administrador')
        .setDescription(roleList)
        .setColor('#1D9BF0')
        .setFooter({ text: `Total: ${roles.size} roles` })
        .setTimestamp();

      await message.reply({ embeds: [embed] });
    } catch (error) {
      console.error('❌ Error en adminroles:', error);
      message.reply('❌ Hubo un error al procesar el comando').catch(() => {});
    }
  },
};
