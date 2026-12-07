/**
 * Auto-clean messages from specific channels
 * Automatically deletes messages except bot embeds
 */

// Lee canales desde .env, separados por comas
const AUTOCLEAN_CHANNELS_ENV = (process.env.AUTOCLEAN_CHANNELS || '').split(',').filter(id => id.trim());
const AUTOCLEAN_CHANNELS = AUTOCLEAN_CHANNELS_ENV.map(id => id.trim());

const DELAY_MS = 500; // Delay antes de eliminar (ms)

/**
 * Setup auto-clean listener
 * @param {Client} client - Discord client
 */
function setupAutoClean(client) {
  if (AUTOCLEAN_CHANNELS.length === 0) {
    console.log('⏭️ Auto-clean desactivado (sin canales configurados en AUTOCLEAN_CHANNELS)');
    return;
  }

  client.on('messageCreate', async (message) => {
    try {
      // Ignorar si es bot o no está en canal de auto-limpieza
      if (message.author.bot) return;
      if (!AUTOCLEAN_CHANNELS.includes(message.channelId)) return;

      // Pequeño delay para evitar race conditions
      setTimeout(async () => {
        try {
          await message.delete();
          console.log(`🗑️ Mensaje auto-eliminado en ${message.channelId}`);
        } catch (error) {
          if (!error.message.includes('Unknown Message')) {
            console.error('❌ Error eliminando mensaje en autoclean:', error.message);
          }
        }
      }, DELAY_MS);
    } catch (error) {
      console.error('❌ Error en setupAutoClean:', error.message);
    }
  });

  console.log(`✅ Auto-clean activado para canales: ${AUTOCLEAN_CHANNELS.join(', ')}`);
}

/**
 * Add a channel to auto-clean list
 * @param {string} channelId - Channel ID
 */
function addAutoCleanChannel(channelId) {
  if (!AUTOCLEAN_CHANNELS.includes(channelId)) {
    AUTOCLEAN_CHANNELS.push(channelId);
    console.log(`✅ Canal ${channelId} agregado a auto-limpieza`);
  }
}

/**
 * Remove a channel from auto-clean list
 * @param {string} channelId - Channel ID
 */
function removeAutoCleanChannel(channelId) {
  const index = AUTOCLEAN_CHANNELS.indexOf(channelId);
  if (index > -1) {
    AUTOCLEAN_CHANNELS.splice(index, 1);
    console.log(`✅ Canal ${channelId} removido de auto-limpieza`);
  }
}

/**
 * Get auto-clean channels list
 * @returns {Array} Array of channel IDs
 */
function getAutoCleanChannels() {
  return [...AUTOCLEAN_CHANNELS];
}

module.exports = {
  setupAutoClean,
  addAutoCleanChannel,
  removeAutoCleanChannel,
  getAutoCleanChannels,
};
