// v2.0 - JavaScript Bot with Verification System Integration
const { Client, GatewayIntentBits, Collection, ActivityType } = require('discord.js');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

// ✨ Initialize auto-clean utility
const { setupAutoClean } = require('./utils/autoclean');

// ⚠️ CRITICAL: Initialize verification system FIRST before loading commands
console.log('\n' + '='.repeat(50));
console.log('🔌 INITIALIZING VERIFICATION SYSTEM');
console.log('='.repeat(50) + '\n');

try {
  const { connectDB } = require('../Verify-sistem/database/connection');
  connectDB();
  
  const { startCleanupSchedule } = require('../Verify-sistem/utils/cleanupManager');
  startCleanupSchedule(30 * 60 * 1000);
  console.log('✅ Cleanup schedule started');
  
  console.log('🌐 Loading verification server...');
  const verificationServer = require('../Verify-sistem/web/server');
  console.log('✅ Verification server module loaded');
  
  const WEB_PORT = process.env.PORT || process.env.WEB_PORT || 3001;
  console.log(`🚀 Starting web server on port ${WEB_PORT}...`);
  
  const server = verificationServer.app.listen(WEB_PORT, '0.0.0.0', () => {
    console.log(`✅ Verification web server running on port ${WEB_PORT}`);
  });

  server.on('error', (err) => {
    console.error('❌ Web server error:', err.message);
    if (err.code === 'EADDRINUSE') {
      console.error(`   ⚠️ Port ${WEB_PORT} is already in use`);
    }
  });

  console.log('✅ Verification system initialized\n');
  global.verificationServerReady = true;
  global.verificationServer = verificationServer;
} catch (error) {
  console.error('❌ ERROR IN VERIFICATION SYSTEM:', error.message);
  console.error('❌ Stack:', error.stack);
  console.warn('⚠️ Verification system disabled - bot will run with moderation only');
  global.verificationServerReady = false;
}

console.log('='.repeat(50));
console.log('🤖 INITIALIZING DISCORD BOT');
console.log('='.repeat(50) + '\n');

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.DirectMessages,
  ],
});

// Make client global for web server
global.discordClient = client;

// Set Discord client for verification server if it's ready
if (global.verificationServerReady && global.verificationServer) {
  global.verificationServer.setDiscordClient(client);
}

client.commands = new Collection();
client.prefixes = [',', ';']; // Múltiples prefixes soportados

// Cargar comandos de moderación
const commandsPath = path.join(__dirname, 'commands');
const commandFolders = fs.readdirSync(commandsPath);

for (const folder of commandFolders) {
  const folderPath = path.join(commandsPath, folder);
  const commandFiles = fs.readdirSync(folderPath).filter(file => file.endsWith('.js'));

  for (const file of commandFiles) {
    const filePath = path.join(folderPath, file);
    const command = require(filePath);
    if (command.name && command.execute) {
      client.commands.set(command.name, command);
      console.log(`✅ Comando cargado: ${command.name}`);
    }
  }
}

// Load verification commands (slash commands only)
const verificationCommandsPath = path.join(__dirname, '..', 'Verify-sistem', 'commands');
if (fs.existsSync(verificationCommandsPath)) {
  const verifyCommandFiles = fs.readdirSync(verificationCommandsPath).filter(file => file.endsWith('.js'));
  
  for (const file of verifyCommandFiles) {
    const filePath = path.join(verificationCommandsPath, file);
    const command = require(filePath);
    // Only load if it has SlashCommandBuilder (slash commands)
    if (command.data && command.data.toJSON && command.execute) {
      client.commands.set(command.data.name, command);
      console.log(`✅ Comando de verificación cargado: ${command.data.name}`);
    }
  }
}

// Evento: Bot conectado
client.once('clientReady', () => {
  console.log(`✅ Bot conectado como ${client.user.tag}`);
  client.user.setActivity('Moderación', { type: ActivityType.Watching });
  
  // ✨ Initialize auto-clean
  setupAutoClean(client);
});

// Evento: Interacción (slash commands, buttons, etc.)
client.on('interactionCreate', async (interaction) => {
  if (interaction.isChatInputCommand()) {
    const command = client.commands.get(interaction.commandName);
    if (!command) return;

    try {
      await command.execute(interaction, client);
    } catch (error) {
      console.error(`Error ejecutando comando ${interaction.commandName}:`, error);
      await interaction.reply({ content: '❌ Error al ejecutar el comando', ephemeral: true }).catch(() => {});
    }
  } else if (interaction.isButton()) {
    // Handle button interactions for LOA approval/rejection and verification
    const customId = interaction.customId;
    
    if (customId.startsWith('loa_approve_')) {
      // Parse: loa_approve_staffId_days_loaType
      const parts = customId.split('_');
      const staffId = parts[2];
      const days = parseInt(parts[3]);
      const loaType = parts[4];
      
      try {
        const loaCommand = client.commands.get('loa');
        if (loaCommand && loaCommand.handleApproveButton) {
          await loaCommand.handleApproveButton(interaction, staffId, days, loaType);
        } else {
          await interaction.reply({ content: '❌ LOA approve handler not found', ephemeral: true });
        }
      } catch (error) {
        console.error('Error handling LOA approve button:', error);
        await interaction.reply({ content: '❌ Error approving LOA', ephemeral: true }).catch(() => {});
      }
    } else if (customId.startsWith('loa_reject_')) {
      // Parse: loa_reject_staffId
      const staffId = customId.split('_')[2];
      
      try {
        const loaCommand = client.commands.get('loa');
        if (loaCommand && loaCommand.handleRejectButton) {
          await loaCommand.handleRejectButton(interaction, staffId);
        } else {
          await interaction.reply({ content: '❌ LOA reject handler not found', ephemeral: true });
        }
      } catch (error) {
        console.error('Error handling LOA reject button:', error);
        await interaction.reply({ content: '❌ Error rejecting LOA', ephemeral: true }).catch(() => {});
      }
    } else if (customId.startsWith('verify_button_')) {
      // Parse: verify_button_guildId
      try {
        await interaction.deferReply({ ephemeral: true });
        
        try {
          // Call internal function directly instead of HTTP to avoid latency/self-call issues
          const Verification = require('../Verify-sistem/database/models/Verification');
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
            expiresAt: new Date(Date.now() + 15 * 60 * 1000)
          });
          await verification.save();

          const webUrl = process.env.WEB_URL || 'http://localhost:3000';
          const url = `${webUrl}/verify?code=${code}&userId=${interaction.user.id}`;
          
          await interaction.editReply({
            content: `🔐 **Verification Link Generated**\n\nClick the button below to verify your Roblox account:\n\n[Verify Account](${url})\n\n⏱️ Link valid for 15 minutes`,
            ephemeral: true
          });

          console.log(`✅ Verification link sent to ${interaction.user.username}`);
        } catch (error) {
          console.error('Error generating verification link:', error.message);
          return interaction.editReply({
            content: `❌ Error generating verification link: ${error.message}`,
            ephemeral: true,
          });
        }
      } catch (error) {
        console.error('Error handling verify button:', error);
        await interaction.editReply({
          content: '❌ Error generating verification link',
          ephemeral: true
        }).catch(() => {});
      }
    }
  }
});

// Load events from src/events
const eventsPath = path.join(__dirname, 'events');
const eventFiles = fs.readdirSync(eventsPath).filter(file => file.endsWith('.js'));

console.log('📝 Cargando eventos locales...');
const messageCreateEvent = require(path.join(eventsPath, 'messageCreate.js'));
client.on('messageCreate', messageCreateEvent);
console.log('✅ Listener de messageCreate registrado');

for (const file of eventFiles) {
  if (file === 'messageCreate.js') continue; // Ya lo registramos arriba
  
  const filePath = path.join(eventsPath, file);
  const event = require(filePath);
  
  if (event.name && event.execute) {
    // For standard event format
    if (event.once) {
      client.once(event.name, (...args) => event.execute(client, ...args));
    } else {
      client.on(event.name, (...args) => event.execute(client, ...args));
    }
  }
}

// Load verification events (if they exist) - but skip if already loaded from src/events
const verificationEventsPath = path.join(__dirname, '..', 'Verify-sistem', 'events');
if (fs.existsSync(verificationEventsPath)) {
  const verifyEventFiles = fs.readdirSync(verificationEventsPath).filter(file => file.endsWith('.js'));
  
  for (const file of verifyEventFiles) {
    // Skip if this event is already loaded from src/events
    if (eventFiles.includes(file)) {
      console.log(`⏭️ Saltando evento duplicado: ${file}`);
      continue;
    }
    
    const filePath = path.join(verificationEventsPath, file);
    const event = require(filePath);
    if (event.name && event.execute) {
      if (event.once) {
        client.once(event.name, (...args) => event.execute(client, ...args));
      } else {
        client.on(event.name, (...args) => event.execute(client, ...args));
      }
    }
  }
}

// Manejo de errores
client.on('error', error => {
  if (error.message && error.message.includes('Cannot convert undefined or null to object')) {
    return;
  }
  console.error('❌ Error del cliente:', error);
});

process.on('unhandledRejection', error => {
  if (error && error.message && error.message.includes('Cannot convert undefined or null to object')) {
    return;
  }
  console.error('❌ Error no manejado:', error);
});

process.on('uncaughtException', error => {
  if (error && error.message && error.message.includes('Cannot convert undefined or null to object')) {
    return;
  }
  console.error('❌ Excepción no capturada:', error);
});

// Initialize local SQLite database for warns and persistent roles
(async () => {
  try {
    // Debug: Print all env vars related to mongo
    console.log('🔍 DEBUG - Checking environment variables:');
    console.log('   MONGODB_URI exists?', !!process.env.MONGODB_URI);
    if (process.env.MONGODB_URI) {
      const uriPreview = process.env.MONGODB_URI.substring(0, 60);
      console.log('   MONGODB_URI preview:', `${uriPreview}...`);
    }
    
    // Try MongoDB first (recommended for Railway)
    // MongoDB should already be initialized by verification system
    if (process.env.MONGODB_URI && process.env.MONGODB_URI !== 'mongodb+srv://username:password@cluster.mongodb.net/clans-bot?retryWrites=true&w=majority') {
      console.log('📦 MongoDB detected - attempting to use MongoDB for warns storage');
      try {
        // Wait a bit for MongoDB to be ready (verification system initializes it first)
        await new Promise(resolve => setTimeout(resolve, 3000));
        
        const mongoDatabase = require('./utils/database-mongo');
        await mongoDatabase.initDatabase();
        console.log('✅ MongoDB warns database initialized successfully');
        global.warnsDatabase = mongoDatabase;
        console.log('✅ global.warnsDatabase set to MongoDB');
      } catch (mongoError) {
        console.warn('⚠️ MongoDB initialization failed:', mongoError.message);
        console.warn('⚠️ Stack:', mongoError.stack);
        console.warn('⚠️ Falling back to SQLite for warns');
        const sqliteDatabase = require('./utils/database');
        await sqliteDatabase.initDatabase();
        console.log('✅ SQLite database initialized (warns will be lost on redeploy without volumes)');
        global.warnsDatabase = sqliteDatabase;
      }
    } else {
      // No MongoDB configured, use SQLite
      console.log('📦 No MongoDB configured or using placeholder - using SQLite for warns');
      console.warn('⚠️ WARNING: Warns will be lost on redeploy. Configure MONGODB_URI or Railway volumes for persistence');
      const sqliteDatabase = require('./utils/database');
      await sqliteDatabase.initDatabase();
      console.log('✅ SQLite database initialized');
      global.warnsDatabase = sqliteDatabase;
    }

    // Verify database is ready
    if (!global.warnsDatabase) {
      throw new Error('Failed to initialize warns database');
    }

    console.log('✅ Warns database is ready and accessible via global.warnsDatabase');
  } catch (error) {
    console.error('❌ Error initializing warns database:', error.message);
    console.error('❌ Stack:', error.stack);
    console.error('❌ WARNS SYSTEM WILL NOT WORK');
    process.exit(1);
  }

  // Iniciar el bot
  const token = process.env.DISCORD_TOKEN;
  if (!token) {
    console.error('❌ Error: DISCORD_TOKEN no está configurado en .env');
    process.exit(1);
  }

  client.login(token);
})();
