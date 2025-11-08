import { TwitterApi } from 'twitter-api-v2';
import { Store } from './store.js';

const BEARER = process.env.TWITTER_BEARER_TOKEN;
if (!BEARER) throw new Error('Falta TWITTER_BEARER_TOKEN en .env');

export const twitter = new TwitterApi(BEARER).readOnly;

const TWEET_FIELDS = ['created_at', 'referenced_tweets', 'in_reply_to_user_id', 'possibly_sensitive', 'entities'];
const USER_FIELDS  = ['name', 'username', 'profile_image_url', 'verified'];
const MEDIA_FIELDS = ['preview_image_url', 'url', 'type', 'alt_text', 'duration_ms', 'height', 'width'];
const EXPANSIONS   = ['author_id', 'attachments.media_keys', 'referenced_tweets.id', 'referenced_tweets.id.author_id'];

export function normalizeHandle(input) {
  return input.replace(/^@+/, '').trim().toLowerCase();
}

export async function resolveUsername(username) {
  const cached = Store.getCachedUsername(username);
  if (cached) return cached.account_id;

  const { data } = await twitter.v2.userByUsername(username, { 'user.fields': USER_FIELDS });
  if (!data) throw new Error(`No se encontró el usuario @${username}`);
  Store.upsertAccount({ id: data.id, username: data.username, display_name: data.name });
  Store.cacheUsername(username, data.id);
  return data.id;
}

export async function getUserMetaById(userId) {
  const { data } = await twitter.v2.user(userId, { 'user.fields': USER_FIELDS });
  return data;
}

export async function fetchLatestTweets(userId, sinceId) {
  // Documentación: GET /2/users/:id/tweets
  const params = {
    exclude: ['retweets'], // por defecto, filtramos RT; luego aplicamos según suscripción
    max_results: 10,
    expansions: EXPANSIONS.join(','),
    'tweet.fields': TWEET_FIELDS.join(','),
    'user.fields': USER_FIELDS.join(','),
    'media.fields': MEDIA_FIELDS.join(',')
  };
  if (sinceId) params.since_id = sinceId;

  const res = await twitter.v2.userTimeline(userId, params);
  // Devuelve paginator; convertimos a arreglo
  const tweets = res.tweets ?? [];
  // Asociaciones
  const includes = res.includes ?? {};
  return { tweets, includes };
}

export function filterTweetForSubscription(tweet, { include_retweets, include_replies }) {
  // RT: referenced_tweets con type = "retweeted"
  const isRT = tweet?.referenced_tweets?.some(rt => rt.type === 'retweeted');
  const isReply = tweet?.referenced_tweets?.some(rt => rt.type === 'replied_to') || !!tweet.in_reply_to_user_id;

  if (isRT && !include_retweets) return false;
  if (isReply && !include_replies) return false;
  return true;
}

export function expandMedia(tweet, includes) {
  const mediaKeys = tweet?.attachments?.media_keys ?? [];
  const media = (includes?.media ?? []).filter(m => mediaKeys.includes(m.media_key));
  return media;
}

export function buildTweetUrl(author, tweetId) {
  const u = author?.username || 'x';
  return `https://x.com/${u}/status/${tweetId}`;
}
