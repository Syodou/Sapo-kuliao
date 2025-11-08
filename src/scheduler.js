import { Store } from './store.js';
import { fetchLatestTweets, getUserMetaById, filterTweetForSubscription, expandMedia, buildTweetUrl } from './twitter.js';
import { sleep } from './utils.js';
import { EmbedBuilder } from 'discord.js';

function byGuild(subs) {
  const map = new Map();
  for (const s of subs) {
    if (!map.has(s.guild_id)) map.set(s.guild_id, []);
    map.get(s.guild_id).push(s);
  }
  return map;
}

function groupByAccount(subs) {
  const map = new Map();
  for (const s of subs) {
    if (!map.has(s.account_id)) map.set(s.account_id, []);
    map.get(s.account_id).push(s);
  }
  return map;
}

export function startScheduler(client, { defaultIntervalSec }) {
  let running = false;

  const loop = async () => {
    if (running) return;
    running = true;
    try {
      const subs = Store.listSubscriptions();
      if (subs.length === 0) return;
      const grouped = groupByAccount(subs);

      // Poll por cuenta para reutilizar since_id global
      for (const [accountId, subsForAccount] of grouped.entries()) {
        const acct = Store.getAccountById(accountId) || {};
        const since = acct.last_tweet_id;
        let backoffMs = 0;

        try {
          const { tweets, includes } = await fetchLatestTweets(accountId, since);
          // Si hay tweets nuevos, ordenamos del más antiguo al más reciente para publicar en orden cronológico
          const ordered = [...tweets].sort((a, b) => BigInt(a.id) - BigInt(b.id));

          if (ordered.length > 0) {
            // Resolvemos autor (por si no viene)
            const author = includes?.users?.find(u => u.id === accountId) || await getUserMetaById(accountId);

            for (const tw of ordered) {
              // Publicamos por cada suscripción según filtros
              const media = expandMedia(tw, includes);
              const url = buildTweetUrl(author, tw.id);

              const text = tw.text || '';
              for (const sub of subsForAccount) {
                const ok = filterTweetForSubscription(tw, {
                  include_retweets: !!sub.include_retweets,
                  include_replies: !!sub.include_replies
                });
                if (!ok) continue;

                const channel = await client.channels.fetch(sub.channel_id).catch(() => null);
                if (!channel) continue;

                const embed = new EmbedBuilder()
                  .setAuthor({ name: `${author.name} (@${author.username})`, url, iconURL: author.profile_image_url })
                  .setDescription(text.length > 4096 ? text.slice(0, 4093) + '…' : text)
                  .setURL(url)
                  .setFooter({ text: 'X (Twitter)' })
                  .setTimestamp(new Date(tw.created_at ?? Date.now()));

                // Imagen/Video thumb
                const firstImg = media.find(m => m.type === 'photo');
                const firstVideo = media.find(m => m.type === 'video' || m.type === 'animated_gif');

                if (firstImg?.url) embed.setImage(firstImg.url);
                else if (firstVideo?.preview_image_url) embed.setImage(firstVideo.preview_image_url);

                await channel.send({ content: url, embeds: [embed] }).catch(() => {});
              }
            }
            // Actualizamos last_tweet_id al mayor
            const maxId = ordered[ordered.length - 1].id;
            Store.setAccountLastTweet(accountId, maxId);
          }
        } catch (err) {
          // Rate limit/backoff básico
          const msg = String(err?.data?.title || err?.message || err);
          if (/Too Many Requests|rate limit/i.test(msg)) {
            backoffMs = Math.max(backoffMs * 2, 10_000);
          } else {
            backoffMs = Math.min(Math.max(backoffMs * 2, 2_000), 60_000);
          }
        }

        if (backoffMs > 0) await sleep(backoffMs);
        // Pequeño delay entre cuentas para ser amables con la API
        await sleep(500);
      }
    } finally {
      running = false;
    }
  };

  // Un loop por guild con intervalos configurables
  const tickers = new Map();

  const restartGuildTicker = (guildId) => {
    if (tickers.has(guildId)) clearInterval(tickers.get(guildId));
    const interval = Math.max(30, Store.getGuildFetchInterval(guildId, defaultIntervalSec));
    const id = setInterval(loop, interval * 1000);
    tickers.set(guildId, id);
  };

  // Inicializar por guild conocido
  const init = () => {
    const grouped = byGuild(Store.listSubscriptions());
    const guildIds = [...grouped.keys()];
    if (guildIds.length === 0) {
      // De todos modos tener un ticker global
      const id = setInterval(loop, defaultIntervalSec * 1000);
      tickers.set('global', id);
      return;
    }
    guildIds.forEach(g => restartGuildTicker(g));
  };

  init();

  return {
    restartGuildTicker
  };
}
