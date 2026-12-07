module.exports = {
  name: 'purge',
  moderatorOnly: true,
  execute: async (message, args) => {
    if (args.length === 0) {
      return message.reply('❌ Uso: `,purge <cantidad>`');
    }

    const amount = parseInt(args[0]);

    if (isNaN(amount) || amount < 1 || amount > 1000) {
      return message.reply('❌ Cantidad inválida. Máximo 1000 mensajes');
    }

    try {
      // Eliminar el mensaje del comando
      await message.delete();

      // Eliminar los mensajes especificados
      const deleted = await message.channel.bulkDelete(amount, true);

      // Respuesta confirmando
      const confirmMsg = await message.channel.send(`✅ Se eliminaron ${deleted.size} mensajes`);
      setTimeout(() => confirmMsg.delete().catch(() => {}), 3000);
    } catch (error) {
      console.error('❌ Error en purge:', error);
      message.reply('❌ Hubo un error al eliminar mensajes').catch(() => {});
    }
  },
};
