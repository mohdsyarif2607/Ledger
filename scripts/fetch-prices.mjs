// Fetches end-of-day prices for the symbols in watchlist.json and writes prices.json.
// Runs on GitHub Actions (see .github/workflows/prices.yml). It never sees your holdings or amounts.
import fs from 'node:fs';

const env = process.env;
const W = JSON.parse(fs.readFileSync(process.env.WATCHLIST || 'watchlist.json', 'utf8'));
const OUT = process.env.PRICES_OUT || 'prices.json';
let old = {};
try { old = JSON.parse(fs.readFileSync(OUT, 'utf8')); } catch (e) {}
const today = new Date().toISOString().slice(0, 10);
const UA = { 'User-Agent': 'Mozilla/5.0 (compatible; ledger-price-bot)' };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const num = v => { const n = parseFloat(String(v ?? '').replace(/,/g, '')); return isFinite(n) ? n : NaN; };
const pos = x => (x > 0 ? x : 0);
const dateOf = t => (t ? new Date(t * 1000).toISOString().slice(0, 10) : today);

async function J(url, headers) {
  const r = await fetch(url, { headers });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.json();
}
async function T(url, headers) {
  const r = await fetch(url, { headers });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.text();
}

// symbol each provider should be asked for
function symFor(p, a) {
  if (a.qsym) return a.qsym;
  const s = a.symbol.trim();
  if (a.class === 'us') return p === 'stooq' ? s.toLowerCase().replace(/\./g, '-') + '.us' : s.toUpperCase();
  if (a.class === 'bursa' || a.class === 'reit') {
    if (p === 'yahoo' || p === 'fmp') return s + '.KL';
    if (p === 'twelvedata') return s + ':XKLS';
    return null; // finnhub free, stooq and Alpha Vantage: skip unless a lookup symbol is set
  }
  if (a.class === 'crypto') return p === 'yahoo' ? s.toUpperCase() + '-USD' : null;
  return null;
}

let sheet = null;
async function sheetTable() {
  if (sheet) return sheet;
  sheet = {};
  for (const l of (await T(env.SHEET_CSV_URL)).split(/\r?\n/)) {
    const v = l.split(',').map(x => x.replace(/^"|"$/g, '').trim());
    const p = num(v[1]);
    if (v[0] && p > 0) sheet[v[0].toUpperCase().replace(/^[A-Z]+:/, '')] = { p, prev: pos(num(v[2])) };
  }
  return sheet;
}

const PROVIDERS = {
  finnhub: { key: 'FINNHUB_KEY', async get(s) {
    const j = await J('https://finnhub.io/api/v1/quote?symbol=' + encodeURIComponent(s) + '&token=' + env.FINNHUB_KEY);
    return j.c > 0 ? { p: j.c, prev: pos(j.pc), date: dateOf(j.t) } : null; } },
  twelvedata: { key: 'TWELVEDATA_KEY', async get(s) {
    const j = await J('https://api.twelvedata.com/quote?symbol=' + encodeURIComponent(s) + '&apikey=' + env.TWELVEDATA_KEY);
    const p = num(j.close);
    return p > 0 ? { p, prev: pos(num(j.previous_close)), date: (j.datetime || '').slice(0, 10) || today } : null; } },
  fmp: { key: 'FMP_KEY', async get(s) {
    const j = await J('https://financialmodelingprep.com/stable/quote?symbol=' + encodeURIComponent(s) + '&apikey=' + env.FMP_KEY);
    const q = Array.isArray(j) ? j[0] : null;
    return q && q.price > 0 ? { p: q.price, prev: pos(q.previousClose), date: dateOf(q.timestamp) } : null; } },
  alphavantage: { key: 'ALPHAVANTAGE_KEY', async get(s) {
    const j = await J('https://www.alphavantage.co/query?function=GLOBAL_QUOTE&symbol=' + encodeURIComponent(s) + '&apikey=' + env.ALPHAVANTAGE_KEY);
    const q = j['Global Quote'] || {}, p = num(q['05. price']);
    return p > 0 ? { p, prev: pos(num(q['08. previous close'])), date: q['07. latest trading day'] || today } : null; } },
  yahoo: { async get(s, a) {
    const j = await J('https://query1.finance.yahoo.com/v8/finance/chart/' + encodeURIComponent(s) + '?range=5d&interval=1d', UA);
    const m = j && j.chart && j.chart.result && j.chart.result[0] && j.chart.result[0].meta;
    if (!m || !(m.regularMarketPrice > 0)) return null;
    if (m.currency && a.currency && m.currency.toUpperCase() !== a.currency.toUpperCase()) throw new Error('currency ' + m.currency + ' is not ' + a.currency);
    const cl = ((j.chart.result[0].indicators || {}).quote || [{}])[0].close || [];
    const closes = cl.filter(x => x > 0);
    // second-to-last daily close = the previous trading day (chartPreviousClose is the close before the whole 5-day range)
    const prev = closes.length >= 2 ? closes[closes.length - 2] : pos(m.chartPreviousClose);
    return { p: m.regularMarketPrice, prev, date: dateOf(m.regularMarketTime) }; } },
  stooq: { async get(s) {
    const t = (await T('https://stooq.com/q/l/?s=' + encodeURIComponent(s) + '&f=sd2c&h&e=csv', UA)).trim().split(/\r?\n/);
    const v = (t[1] || '').split(',');
    const p = num(v[2]);
    return p > 0 ? { p, prev: 0, date: /^\d{4}-\d\d-\d\d$/.test(v[1]) ? v[1] : today } : null; } },
  sheet: { key: 'SHEET_CSV_URL', async get(s, a) {
    const q = (await sheetTable())[(a.qsym || a.symbol).toUpperCase().replace(/^[A-Z]+:/, '')];
    return q ? { ...q, date: today } : null; } },
};

async function coingecko(list) {
  const out = {}, ids = [...new Set(list.map(a => a.cg).filter(Boolean))];
  if (!ids.length) return out;
  const j = await J('https://api.coingecko.com/api/v3/simple/price?ids=' + ids.join(',') + '&vs_currencies=usd');
  for (const a of list) if (a.cg && j[a.cg] && j[a.cg].usd > 0) out[a.id] = { p: j[a.cg].usd, prev: 0, date: today, src: 'coingecko' };
  return out;
}

const order = (env.PROVIDER_ORDER || 'finnhub,twelvedata,fmp,alphavantage,yahoo,stooq,sheet').split(',').map(s => s.trim()).filter(Boolean);
const usable = order.filter(p => PROVIDERS[p] && (!PROVIDERS[p].key || env[PROVIDERS[p].key]));
console.log('Providers in use:', usable.join(', ') || 'none');
if (!usable.some(p => PROVIDERS[p].key)) console.log('WARNING: no API key found. Keyless sources (Yahoo, Stooq) are often blocked from GitHub servers. Add FINNHUB_KEY (or another key) under Settings > Secrets and variables > Actions.');

const latest = {}, failed = [], errors = {};
const assets = (W.assets || []).filter(a => a && a.id && a.symbol);

try { Object.assign(latest, await coingecko(assets.filter(a => a.class === 'crypto'))); } catch (e) { console.log('coingecko:', e.message); }

for (const a of assets) {
  if (latest[a.id]) continue;
  let got = null;
  const why = [];
  for (const p of usable) {
    const s = symFor(p, a);
    if (!s) continue;
    try {
      const q = await PROVIDERS[p].get(s, a);
      if (q && q.p > 0) { got = { ...q, src: p }; break; }
    } catch (e) { console.log(`${a.symbol} via ${p}: ${e.message}`); why.push(p + ': ' + e.message); }
    await sleep(p === 'alphavantage' ? 13000 : 250);
  }
  if (got) latest[a.id] = got; else { failed.push(a.symbol); errors[a.symbol] = why.length ? why : ['no provider has a symbol for this (set a lookup symbol)']; }
  await sleep(150);
}

// exchange rates, as MYR per 1 unit of each currency
const fx = {};
try {
  const j = await J('https://open.er-api.com/v6/latest/USD');
  if (j.rates && j.rates.MYR > 0) {
    fx.USD = j.rates.MYR;
    for (const c of W.ccys || []) if (j.rates[c] > 0) fx[c] = j.rates.MYR / j.rates[c];
  }
} catch (e) { console.log('fx:', e.message); }

const n = Object.keys(latest).length;
console.log(`Got ${n} of ${assets.length} prices.` + (failed.length ? ' Missing: ' + failed.join(', ') : ''));
if (assets.length && !n && !fx.USD) { console.error('Nothing fetched, leaving prices.json unchanged.'); process.exit(1); }
const stockFail = assets.some(a => a.class !== 'crypto') && !assets.some(a => a.class !== 'crypto' && latest[a.id]);

const days = old.days || {};
for (const [id, q] of Object.entries(latest)) {
  const d = q.date || today;
  (days[d] = days[d] || { p: {} }).p = { ...(days[d].p || {}), [id]: q.p };
}
if (Object.keys(fx).length) (days[today] = days[today] || { p: {} }).fx = fx;
const keep = Object.keys(days).sort().slice(-150);
const outDays = {}; keep.forEach(k => (outDays[k] = days[k]));
fs.writeFileSync(OUT, JSON.stringify({ updated: new Date().toISOString(), fx, latest, failed, errors, days: outDays }, null, 1) + '\n');
console.log('Wrote', OUT);
if (stockFail) { console.error('No stock or ETF price could be fetched. See the lines above for why.'); process.exitCode = 1; }
