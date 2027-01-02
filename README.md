# Ledger – personal investment tracker

Plain HTML, CSS and JavaScript. No build step, no server, no Claude. Host the three files on GitHub Pages.

- Holdings table with average buy price, current value and P&L in MYR and USD
- Allocation chart (by asset class or by holding) with target allocation
- Daily log that carries forward from the previous day: add today's transactions and the totals update
- Saves `portfolio.json` to your own Google Drive (`drive.file` scope) and keeps a copy in the browser
- Live US stock and ETF prices from Finnhub, crypto from CoinGecko, USD/MYR from open.er-api.com

The first time you open it, it shows made-up example data so you can see it working. Remove it with one click (Overview → "Remove sample data").

## 1. Put it on GitHub Pages

1. Create a GitHub repository (public is fine, your data is not in it).
2. Upload `index.html`, `styles.css` and `app.js` to the repository root.
3. Settings → Pages → Build and deployment → Deploy from a branch → `main` / `/ (root)` → Save.
4. Your site is at `https://YOUR-USERNAME.github.io/YOUR-REPO/`. Note the part before the first path: `https://YOUR-USERNAME.github.io` is your **origin**.

## 2. Create the Google sign-in (Client ID)

1. Open https://console.cloud.google.com and create a project (any name).
2. APIs & Services → Library → search **Google Drive API** → Enable.
3. APIs & Services → OAuth consent screen (Google Auth Platform): choose **External**, fill in the app name and your email.
   - Data access / Scopes: add `https://www.googleapis.com/auth/drive.file` (non-sensitive).
   - Audience: while the app is in **Testing**, add your own Google account under **Test users**. You can also publish it to production; `drive.file` needs no verification.
4. APIs & Services → Credentials → Create credentials → **OAuth client ID** → Application type **Web application**.
   - Authorised JavaScript origins: add your origin exactly, e.g. `https://YOUR-USERNAME.github.io` (no path, no trailing slash).
   - You do not need a redirect URI.
5. Copy the **Client ID** (ends in `.apps.googleusercontent.com`).

## 3. Get a Finnhub key

Register free at https://finnhub.io and copy your API key. The free plan covers **US stocks and ETFs** only. Bursa Malaysia prices are not available on the free plan, so enter those by hand (✎ or "Paste prices").

## 4. Connect

1. Open your site → **Connect Drive**.
2. Paste the Client ID and the Finnhub key → **Connect Google Drive** → choose your account → allow access.
3. A file called `portfolio.json` appears in My Drive. From now on every change is saved to it.

## Things worth knowing

- Google sign-in tokens last about an hour and are kept in memory only. On a new visit the header shows **Reconnect Drive**; one click signs you back in. Everything is still saved in your browser while disconnected and syncs when you reconnect.
- With the `drive.file` scope the app can only see files it created. If you later change to a different Client ID, it will not find the old `portfolio.json`.
- API keys and the Client ID live in this browser's local storage only. They are never written to `portfolio.json` or to backups.
- If two devices change the data at once, Ledger asks whether to merge, use Drive's version or keep the device's version.
- Settings → Backup downloads a `.json` backup and a `.csv` of every transaction.
- Prices: US via Finnhub, crypto via CoinGecko (BTC, ETH, SOL, XRP, BNB, DOGE, ADA, USDT, USDC, DOT, LTC, AVAX, TRX, LINK), FX via open.er-api.com. Bursa, ASNB and unit trusts, gold and REITs each have their own tab and are priced by hand.
- "Invested" in the daily log means net money in: buys plus fees minus sale proceeds. It is not the same as cost basis on the Overview tab.

## Files

- `index.html`: page structure
- `styles.css`: styling (follows your light/dark setting)
- `app.js`: all logic

## Your own data (merged from your two Google Sheets)

`ledger-import.json` holds your Investment Portfolio and Stock/ETF sheets in Ledger's format. In the app: **Settings & backup → Restore from backup**, choose that file. It replaces the sample data.

How the sheets map:

- **Deposits and withdrawals** per class (your Deposit/Withdraw tabs) are the "Money in and out" list on each class tab. Profit = balance + withdrawals − deposits, as on your Dashboard.
- **Accounts** (ASB, gold, unit trust, robo, money market, crypto, cash) have a balance you update by hand (✎) and deposits/withdrawals you log.
- **US stocks** keep full transactions (buy, sell, dividend, split), average buy price and P/L in the US tab.
- **Daily record** (your Tracker tab) is the Daily log, with a "By class" view. Click any day (or its "Assets" button) to see the exact quantity, price and value of every stock, coin and account on that date, with Earlier and Later buttons to step through days. Days saved from now on keep exact per-asset amounts; older days are rebuilt from your transactions and saved prices.
- **Price history** (your Tracker ($) tab) is the Price history tab. Ledger saves one price per holding per day automatically from now on.
- USD is the main currency, MYR beneath. One USD/MYR rate is applied to everything, like your Dashboard.

## Added: crypto coins, calculator, more currencies, other price providers

**Your data.** `ledger-import.json` now also has every coin from `Crypto_Portfolio.xlsx` (26 coins, 145 trades, daily prices from your two crypto trackers). Crypto profit is still measured against the MYR you paid in and took out, as on your Dashboard. From `2026_Investment_Portfolio.xlsx` I added only what was missing: the money-market withdrawals on 2025-10-27 (70.02) and 2025-11-25 (100.02), the crypto withdrawal on 2025-11-10 (92.02), and two small fixes (US withdrawal 23.20 became 23.21, and 742.31 moved from 19 May to 16 May 2025). Restore it from Settings → Restore from backup. Do not commit it to a public repo.

**Calculator.** The Calculator tab does what the Cal tab does: by sell price, by target %, or by quantity, plus a "what if it moves ±%" table and the 10-year growth projection. "Start from a holding" fills it from something you own.

**Cash reserve and other currencies.** The Cash tab shows a cash total for each currency. Settings → Other currencies adds SGD, EUR and so on, with a rate to MYR (fetched automatically, editable). Cash accounts and holdings can then use any of them.

**Price providers.** Connections → Price provider: Finnhub, Alpha Vantage, Twelve Data, Financial Modeling Prep, a published Google Sheet, or any custom URL. Google Finance has no public API, so the Google Sheet option is the way to use it: a sheet with `=GOOGLEFINANCE("AAPL")` (symbol in column A, price in B, previous close in C) published as CSV. Keys and links stay in this browser only. For non-US holdings (Bursa), set a "lookup symbol" on the holding (Set price → Lookup symbol) and make sure your chosen provider covers that exchange. The Alpha Vantage, Twelve Data, FMP and Google Sheet links are written to those services' documented formats but were not tested against the live services.

## Automatic prices (even when the app is closed)

A web page can't run while it is closed, so a free GitHub Action does it for you once a day (06:30 Malaysia time). It fetches prices, saves them in `prices.json`, and the app reads that file the next time you open it. Any days you missed are filled into the daily log and the price history. The job only ever sees ticker symbols, never your amounts or transactions.

**Set up (about 10 minutes, once)**
1. Add these files to your repo: `watchlist.json`, `scripts/fetch-prices.mjs` and `.github/workflows/prices.yml`.
2. In the repo go to Settings → Secrets and variables → Actions, and add a secret for each provider you have a key for: `FINNHUB_KEY`, `TWELVEDATA_KEY`, `FMP_KEY`, `ALPHAVANTAGE_KEY`, and `SHEET_CSV_URL` (the published Google Sheet link with `=GOOGLEFINANCE`). Add only the ones you have.
3. Actions tab → Update prices → Run workflow. After it finishes, `prices.json` appears in the repo.
4. Open the app, Settings → Automatic prices → Check for new prices.

**How each price is found.** For every holding the job tries your providers in turn until one returns a price: Finnhub, Twelve Data, Financial Modeling Prep, Alpha Vantage, then Yahoo Finance and Stooq (no key needed), then your Google Sheet. Change the order with a repository variable called `PROVIDER_ORDER`, for example `yahoo,twelvedata,finnhub`. Crypto uses CoinGecko, then Yahoo. Exchange rates use open.er-api.com.

**Bursa and REITs.** Bursa codes are looked up as `1155.KL` on Yahoo and FMP, and `1155:XKLS` on Twelve Data. If a code needs something different, set a "lookup symbol" on the holding (Set price → Lookup symbol) and download `watchlist.json` again.

**What this can't do.** ASB, gold, unit trusts, robo-advisors and money market funds have no public price feed. Their balances stay as you last entered them, and the daily log carries them forward until you update them. When you add a new holding, download `watchlist.json` again from Settings and replace the one in the repo. The Yahoo and Stooq feeds are unofficial and could change without notice, and none of the provider calls were tested against the live services.

**If it goes quiet.** GitHub can pause scheduled jobs after about 60 days without activity in a repo. If that happens, re-enable it in the Actions tab. If your site doesn't show new prices after a run, open Settings → Pages in the repo and check that it still deploys from your branch.

## Dividends for every class

Accounts (ASNB, unit trust, robo, gold, money market) now take dividends too: open the class tab and press **+ Dividend**, or open the account and press **Dividend**. Choose what happened to the payout: *added to the balance and the balance already includes it* (for payouts that are already in the balance you entered), *added to the balance, add it now* (the balance goes up by the amount), or *paid out to me* (the money left the account, and it counts as profit). Reinvested payouts show in the dividend totals but are not counted as profit a second time, because they are already inside the balance.

The **Dividends** tab has a filter by class and by period (all time, last 12 months or any year), a total per class, a table per holding and the list of every payout, with a CSV download.

## Asset categories

Settings → Asset categories (or "Edit categories" on the Overview) lets you label what you own as Equity growth, Equity income, Mixed asset growth, Fixed income, Capital protection, Commodities, Crypto, or your own. Set a default per class, then override single holdings or accounts. The Overview shows a "By category" chart. The first 7 categories get their own colour; anything else shows as Other. The starting defaults are only a guess (for example ASB as Fixed income, money market as Capital protection), so change them to match how you see each one.
