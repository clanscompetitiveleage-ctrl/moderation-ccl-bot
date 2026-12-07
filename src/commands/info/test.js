module.exports = {
  name: 'test',
  moderatorOnly: false,
  execute: async (message, args) => {
    console.log('🧪 Comando test ejecutado');
    console.log(`Parámetros: message.channel=${message.channel.name}, args=${JSON.stringify(args)}`);
    
    try {
      console.log('📤 Intentando responder...');
      const reply = await message.reply('✅ Bot está funcionando correctamente');
      console.log(`✅ Respuesta enviada: ${reply.id}`);
    } catch (error) {
      console.error('❌ Error al responder:', error.message);
      console.error('Stack:', error.stack);
    }
  },
};
