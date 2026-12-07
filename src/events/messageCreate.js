const { isModerator } = require('../utils/helpers');
const { getAutoCleanChannels } = require('../utils/autoclean');

// Cache para deduplicar mensajes duplicados
const recentMessageIds = new Set();
const DEDUP_TIMEOUT = 500; // 500ms para deduplicación

// Múltiples prefixes soportados
const PREFIXES = [',', ';'];

// Export as a bound function that won't be duplicated
module.exports = function messageCreateHandler(message) {
  // Acceder al client desde message.client
  const client = message.client;
  
  // Debug: log all messages
  console.log(`📨 Mensaje recibido: "${message.content}" de ${message.author.tag}`);

  // Deduplicación: si vimos este mensaje en los últimos 500ms, ignorar
  if (recentMessageIds.has(message.id)) {
    console.log(`⏭️ Mensaje duplicado ignorado (ID: ${message.id})`);
    return;
  }
  
  recentMessageIds.add(message.id);
  setTimeout(() => recentMessageIds.delete(message.id), DEDUP_TIMEOUT);

  if (!message.guild) {
    console.log(`⏭️ Ignorado: no es en servidor`);
    return;
  }

  // ✨ AUTO-CLEAN: Eliminar mensajes de usuarios en canales auto-limpieza
  // Excepto mensajes del bot que contengan embeds
  if (!message.author.bot && getAutoCleanChannels().includes(message.channelId)) {
    console.log(`🗑️ Auto-clean: eliminando mensaje de ${message.author.tag} en canal ${message.channelId}`);
    setTimeout(() => {
      message.delete().catch(error => {
        if (!error.message.includes('Unknown Message')) {
          console.error('❌ Error al auto-eliminar mensaje:', error.message);
        }
      });
    }, 500);
    return; // No procesar más
  }

  if (message.author.bot) {
    console.log(`⏭️ Ignorado: es un bot`);
    return;
  }

  // Detectar cuál prefix se está usando
  let usedPrefix = null;
  for (const prefix of PREFIXES) {
    if (message.content.startsWith(prefix)) {
      usedPrefix = prefix;
      break;
    }
  }

  if (!usedPrefix) {
    console.log(`⏭️ No comienza con ningún prefix válido`);
    return;
  }

  console.log(`🔍 Prefix detectado: "${usedPrefix}"`);

  const args = message.content.slice(usedPrefix.length).trim().split(/ +/);
  const commandName = args.shift().toLowerCase();

  console.log(`🎯 Comando detectado: "${commandName}" con args: ${JSON.stringify(args)}`);

  const command = client.commands.get(commandName);

  if (!command) {
    console.log(`❌ Comando no encontrado: "${commandName}"`);
    return;
  }

  // Verificar permisos de staff ANTES de ejecutar
  // Solo staff puede usar comandos de moderación
  if (!isModerator(message.member)) {
    console.log(`🚫 Usuario ${message.author.tag} no tiene permisos de staff - comando ignorado silenciosamente`);
    return; // No responder nada
  }

  console.log(`✅ Ejecutando comando: ${commandName}`);

  // Execute command and catch errors
  command.execute(message, args).catch(error => {
    console.error(`❌ Error al ejecutar ${commandName}:`, error);
    message.reply('❌ Hubo un error al ejecutar el comando.').catch(() => {});
  });
};
