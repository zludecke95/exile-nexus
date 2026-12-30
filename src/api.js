// Save this file to: D:\PoE2App\exile-nexus\src\api.js
const isTauri = () => typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

async function httpFetch(url, options = {}) {
  const headers = {
    'User-Agent': 'ExileNexus/1.0.0 (contact: your-email@example.com)',
    ...(options.headers || {}),
  };

  if (isTauri()) {
    const { fetch: tauriFetch } = await import('@tauri-apps/plugin-http');
    return tauriFetch(url, { ...options, headers });
  }
  return fetch(url, { ...options, headers });
}

// 1. Live Currency Prices (poe2scout — No Auth Required)
export async function fetchLiveMarketRates(leagueName = 'Standard') {
  const encoded = encodeURIComponent(leagueName);
  const url = `https://api.poe2scout.com/poe2/Leagues/${encoded}/Currency/ByCategory`;
  const res = await httpFetch(url);
  if (!res.ok) throw new Error(`poe2scout HTTP ${res.status}`);
  return res.json();
}

// 2. Live Unique Prices (poe2scout — No Auth Required)
export async function fetchLiveUniques(leagueName = 'Standard') {
  const encoded = encodeURIComponent(leagueName);
  const url = `https://api.poe2scout.com/poe2/Leagues/${encoded}/Uniques/ByCategory`;
  const res = await httpFetch(url);
  if (!res.ok) throw new Error(`poe2scout Uniques HTTP ${res.status}`);
  return res.json();
}

// 3. Official GGG Public Currency Exchange Digest (No Auth Required)
export async function fetchGggCurrencyDigest(timestamp) {
  const url = timestamp
    ? `https://web.poecdn.com/api/currency-exchange/poe2/${timestamp}`
    : `https://web.poecdn.com/api/currency-exchange/poe2/latest`;
  const res = await httpFetch(url);
  if (!res.ok) throw new Error(`GGG CDN HTTP ${res.status}`);
  return res.json();
}

// 4. Official GGG Character Roster (Requires OAuth 2.1 Token once approved)
export async function fetchMyCharacters(accessToken) {
  const res = await httpFetch('https://api.pathofexile.com/character?realm=poe2', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) throw new Error(`GGG Character API HTTP ${res.status}`);
  return res.json();
}