import { SlashCommandBuilder, PermissionFlagsBits } from 'discord.js';
import { Store } from './store.js';
import { normalizeHandle, resolveUsername } from './twitter.js';

export const buildCommands = () => [
  new SlashCommandBuilder()
    .setName('tw')
    .setDescription('Sistema de suscripciones a tweets')
    .addSubcommand(sc =>
      sc.setName('subscribe')
        .setDescription('Suscribe un canal a una cuenta de X')
        .addStringOption(o => o.setName('cuenta').setDescription('@usuario').setRequired(true))
        .addChannelOption(o => o.setName('canal').setDescription('#canal destino').setRequired(true))
        .addBooleanOption(o => o.setName('include_retweets').setDescription('¿Incluir retweets? (por defecto: no)'))
        .addBooleanOption(o => o.setName('include_replies').setDescription('¿Incluir respuestas? (por defecto: no)'))
    )
    .addSubcommand(sc =>
      sc.setName('unsubscribe')
        .setDescription('Cancelar suscripción')
        .addStringOption(o => o.setName('cuenta').setDescription('@usuario').setRequired(true))
        .addChannelOption(o => o.setName('canal').setDescription('#canal').setRequired(true))
    )
    .addSubcommand(sc =>
      sc.setName('list')
        .setDescription('Listar suscripciones del servidor')
    )
    .addSubcommand(sc =>
      sc.setName('test')
        .setDescription('Probar publicación del último tweet')
        .addStringOption(o => o.setName('cuenta').setDescription('@usuario').setRequired(true))
    )
    .addSubcommand(sc =>
      sc.setName('settings')
        .setDescription('Configurar opciones')
        .addIntegerOption(o => o.setName('interval').setDescription('Intervalo de fetch (segundos, >=30)').setMinValue(30))
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .toJSON()
];

export async function handleTwInteraction(interaction, schedulerCtl) {
  if (!interaction.isChatInputCommand()) return;
  if (interaction.commandName !== 'tw') return;

  const sub = interaction.options.getSubcommand();
  const guildId = interaction.guildId;

  try {
    if (sub === 'subscribe') {
      const canal = interaction.options.getChannel('canal', true);
      const cuentaRaw = interaction.options.getString('cuenta', true);
      const include_retweets = interaction.options.getBoolean('include_retweets') ?? false;
      const include_replies  = interaction.options.getBoolean('include_replies') ?? false;

      const handle = normalizeHandle(cuentaRaw);
      await interaction.deferReply({ ephemeral: true });

      const userId = await resolveUsername(handle);
      Store.subscribe({
        guild_id: guildId,
        channel_id: canal.id,
        account_id: userId,
        include_retweets,
        include_replies
      });

      // Asegura que la cuenta exista en tabla accounts (resolveUsername ya hace upsert)

      schedulerCtl.restartGuildTicker?.(guildId);

      await interaction.editReply(`✅ Suscrito **@${handle}** en ${canal} · RT:${include_retweets ? 'sí' : 'no'} · Replies:${include_replies ? 'sí' : 'no'}`);
    }

    else if (sub === 'unsubscribe') {
      const canal = interaction.options.getChannel('canal', true);
      const cuentaRaw = interaction.options.getString('cuenta', true);
      const handle = normalizeHandle(cuentaRaw);
      await interaction.deferReply({ ephemeral: true });

      const acct = Store.getAccountByUsername(handle);
      if (!acct) return interaction.editReply(`No encuentro @${handle} en la base de datos.`);

      Store.unsubscribe({ guild_id: guildId, channel_id: canal.id, account_id: acct.id });
      await interaction.editReply(`🗑️ Desuscrito **@${handle}** de ${canal}`);
    }

    else if (sub === 'list') {
      const subs = Store.listSubscriptionsByGuild(guildId);
      if (subs.length === 0) return interaction.reply({ ephemeral: true, content: 'No hay suscripciones en este servidor.' });
      const lines = subs.map(s => `• #${interaction.guild.channels.cache.get(s.channel_id)?.name ?? s.channel_id} ← @${s.username} (RT:${s.include_retweets ? 'sí':'no'}, Replies:${s.include_replies ? 'sí':'no'})`);
      await interaction.reply({ ephemeral: true, content: `Suscripciones:\n${lines.join('\n')}` });
    }

    else if (sub === 'test') {
      const cuentaRaw = interaction.options.getString('cuenta', true);
      const handle = normalizeHandle(cuentaRaw);

      await interaction.deferReply({ ephemeral: true });

      const acct = Store.getAccountByUsername(handle) || { id: await resolveUsername(handle) };
      // No publicamos en canal aquí, solo confirmamos
      await interaction.editReply(`🔎 Test listo para **@${handle}**. Si hay suscripción activa, el próximo ciclo publicará el último tweet si es nuevo para ese canal.`);
    }

    else if (sub === 'settings') {
      const interval = interaction.options.getInteger('interval');
      if (interval) {
        Store.setGuildFetchInterval(guildId, interval);
        schedulerCtl.restartGuildTicker?.(guildId);
        await interaction.reply({ ephemeral: true, content: `⏱️ Intervalo de fetch actualizado a **${interval}s**.` });
      } else {
        const cur = Store.getGuildFetchInterval(guildId, Number(process.env.DEFAULT_FETCH_INTERVAL || 90));
        await interaction.reply({ ephemeral: true, content: `⏱️ Intervalo actual: **${cur}s**.` });
      }
    }
  } catch (err) {
    const msg = err?.message || String(err);
    await interaction.reply({ ephemeral: true, content: `❌ Error: ${msg}` }).catch(() => {});
  }
}
