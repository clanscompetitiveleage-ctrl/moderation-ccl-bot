const { createLogEmbed, sendLog, findUser, findRole } = require('../../utils/helpers');

module.exports = {
  name: 'addrole',
  moderatorOnly: true,
  execute: async (message, args) => {
    if (args.length < 2) {
      return message.reply('❌ Uso: `,addrole <usuario> <rol o nombrerol>`');
    }

    const userIdentifier = args[0];
    const roleIdentifier = args.slice(1).join(' ');

    try {
      const member = await findUser(message.guild, userIdentifier);
      if (!member) {
        return message.reply(`❌ Usuario no encontrado: ${userIdentifier}`);
      }

      // No permitir dar roles a bots
      if (member.user.bot) {
        return message.reply('❌ No puedo asignar roles a bots');
      }

      const role = findRole(message.guild, roleIdentifier);
      if (!role) {
        return message.reply(`❌ Rol no encontrado: ${roleIdentifier}`);
      }

      // Validar permisos del bot
      if (role.position >= message.guild.members.me.roles.highest.position) {
        return message.reply('❌ No tengo permisos para asignar ese rol');
      }

      // ✨ NUEVA VALIDACIÓN: Verificar que el rol a asignar sea más bajo que el rol del usuario
      const executorHighestRole = message.member.roles.highest;
      if (role.position >= executorHighestRole.position) {
        return message.reply(
          `❌ No puedes asignar un rol igual o más alto que el tuyo\n` +
          `Tu rol más alto: ${executorHighestRole.name} (posición ${executorHighestRole.position})\n` +
          `Rol a asignar: ${role.name} (posición ${role.position})`
        );
      }

      if (member.roles.cache.has(role.id)) {
        return message.reply(`❌ ${member.user.tag} ya tiene el rol ${role.name}`);
      }

      await member.roles.add(role);

      const embed = createLogEmbed(
        'ADDROLE',
        'Rol Agregado',
        member.user,
        message.author,
        `Rol: ${role.name}`
      );

      await message.reply({ embeds: [embed] });
      await sendLog(message.guild, embed);
    } catch (error) {
      console.error('❌ Error en addrole:', error);
      message.reply('❌ Hubo un error al procesar el comando').catch(() => {});
    }
  },
};
