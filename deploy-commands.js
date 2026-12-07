const { REST, Routes } = require('discord.js');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const commands = [];

console.log('\n' + '='.repeat(50));
console.log('📋 DISCORD SLASH COMMANDS DEPLOYMENT');
console.log('='.repeat(50) + '\n');

// Load verification slash commands
const verificationCommandsPath = path.join(__dirname, 'Verify-sistem', 'commands');
if (fs.existsSync(verificationCommandsPath)) {
  const commandFiles = fs.readdirSync(verificationCommandsPath).filter(file => file.endsWith('.js'));

  for (const file of commandFiles) {
    const filePath = path.join(verificationCommandsPath, file);
    const command = require(filePath);
    if (command.data && command.data.toJSON) {
      commands.push(command.data.toJSON());
      console.log(`✅ Comando cargado: ${command.data.name}`);
    }
  }
}

console.log(`\n📊 Total de comandos: ${commands.length}\n`);

if (!process.env.DISCORD_TOKEN) {
  console.error('❌ Error: DISCORD_TOKEN no está configurado en .env');
  process.exit(1);
}

if (!process.env.APPLICATION_ID) {
  console.error('❌ Error: APPLICATION_ID no está configurado en .env');
  process.exit(1);
}

const rest = new REST().setToken(process.env.DISCORD_TOKEN);

(async () => {
  try {
    console.log(`🔄 Registrando comandos en Discord...`);
    console.log(`   TOKEN: ${process.env.DISCORD_TOKEN.substring(0, 20)}...`);
    console.log(`   APP_ID: ${process.env.APPLICATION_ID}`);
    console.log(`   GUILD_ID: ${process.env.GUILD_ID || 'Global (puede tardar hasta 1 hora)'}\n`);

    if (process.env.GUILD_ID) {
      // Guild commands (instant)
      console.log(`📤 Registrando en servidor: ${process.env.GUILD_ID}`);
      await rest.put(
        Routes.applicationGuildCommands(process.env.APPLICATION_ID, process.env.GUILD_ID),
        { body: commands },
      );
      console.log(`✅ Comandos registrados en servidor exitosamente`);
    } else {
      // Global commands (puede tomar hasta 1 hora)
      console.log(`📤 Registrando globalmente (puede tardar hasta 1 hora)...`);
      await rest.put(
        Routes.applicationCommands(process.env.APPLICATION_ID),
        { body: commands },
      );
      console.log('✅ Comandos registrados globalmente');
    }

    console.log('\n📋 Comandos disponibles:');
    commands.forEach(cmd => {
      console.log(`  • /${cmd.name} - ${cmd.description}`);
      if (cmd.options && cmd.options.length > 0) {
        cmd.options.forEach(opt => {
          if (opt.choices) {
            console.log(`    - ${opt.name}:`);
            opt.choices.forEach(choice => {
              console.log(`      • ${choice.name}`);
            });
          }
        });
      }
    });
    
    console.log('\n✅ Deployment completado exitosamente\n');
    process.exit(0);
  } catch (error) {
    console.error('\n❌ Error registrando slash commands:');
    console.error(`   ${error.message}`);
    if (error.code) console.error(`   Código: ${error.code}`);
    if (error.status) console.error(`   Status: ${error.status}`);
    console.error('\nVerifica que:');
    console.error('  1. DISCORD_TOKEN sea válido');
    console.error('  2. APPLICATION_ID sea correcto');
    console.error('  3. Tengas conexión a internet');
    process.exit(1);
  }
})();

