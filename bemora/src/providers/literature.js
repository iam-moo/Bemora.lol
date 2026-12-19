import { wrapProviderError } from '../core/errors.js';
import * as cache from '../core/cache.js';

const BASE = 'https://dummyjson.com/quotes';

function normalizeQuote(q) {
  return {
    id: q.id,
    content: q.quote,
    author: q.author,
  };
}

async function getJson(url, timeoutMs = 15000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'bemora/1.0 (+https://github.com/Demon-radio/Bemora.lol)' },
    });
    if (!res.ok) throw new Error(`Request failed with status code ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function getAllQuotes() {
  const cacheKey = 'literature:quotes:all';
  const cached = cache.get(cacheKey);
  if (cached) return cached;

  const data = await getJson(`${BASE}?limit=0`, 20000);
  const quotes = (data.quotes || []).map(normalizeQuote);
  cache.set(cacheKey, quotes, 86400);
  return quotes;
}

export async function getRandomQuote() {
  const cacheKey = 'literature:quote:random';
  const cached = cache.get(cacheKey);
  if (cached) return { ...cached, _cached: true };

  try {
    const data = await getJson(`${BASE}/random`);
    const result = { ...normalizeQuote(data), _cached: false };
    cache.set(cacheKey, result, 3600);
    return result;
  } catch (err) {
    throw wrapProviderError(err, 'literature');
  }
}

export async function searchQuotes({ query, limit = 20, skip = 0 } = {}) {
  try {
    const all = await getAllQuotes();
    const q = String(query || '').trim().toLowerCase();
    const filtered = q
      ? all.filter((item) => item.content.toLowerCase().includes(q) || item.author.toLowerCase().includes(q))
      : all;
    const start = Math.max(0, Number(skip) || 0);
    const end = start + Math.max(1, Number(limit) || 20);
    return {
      total: filtered.length,
      skip: start,
      limit: Math.max(1, Number(limit) || 20),
      quotes: filtered.slice(start, end),
    };
  } catch (err) {
    throw wrapProviderError(err, 'literature');
  }
}
