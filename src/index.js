import 'dotenv/config';
import { Client, GatewayIntentBits, REST, Routes, Partials } from 'discord.js';
import { buildCommands, handleTwInteraction } from './commands.js';
import { startScheduler } from './scheduler.js';

const token = process.env.DISCORD_TOKEN;
const clientId = process.env.DISCORD_CLIENT_ID;
const guildId  = process.env.DISCORD_GUILD_ID; // opcional para registro rápido de comandos en un solo server
const defaultIntervalSec = Number(process.env.DEFAULT_FETCH_INTERVAL || 90);

if (!token || !clientId) throw new Error('Faltan DISCORD_TOKEN o DISCORD_CLIENT_ID');

const client = new Client({
  intents: [GatewayIntentBits.Guilds],
  partials: [Partials.Channel]
});

// Registrar slash commands al inicio
async function registerCommands() {
  const commandsJson = buildCommands();
  const rest = new REST({ version: '10' }).setToken(token);

  if (guildId) {
    await rest.put(Routes.applicationGuildCommands(clientId, guildId), { body: commandsJson });
    console.log('✅ Comandos registrados en guild:', guildId);
  } else {
    await rest.put(Routes.applicationCommands(clientId), { body: commandsJson });
    console.log('✅ Comandos globales registrados (pueden demorar en aparecer).');
  }
}

client.once('ready', async () => {
  console.log(`🤖 Conectado como ${client.user.tag}`);
  await registerCommands();

  const schedulerCtl = startScheduler(client, { defaultIntervalSec });

  client.on('interactionCreate', (i) => handleTwInteraction(i, schedulerCtl));
});

client.login(token);
