# Supabase server setup

The static game stays on GitHub Pages. Supabase provides accounts, cloud saves,
the online-player list, and the server-owned coin wallet.

## Database

1. In Supabase, open **SQL Editor → New query**.
2. Paste and run the complete `supabase/schema.sql` file. It is safe to rerun:
   it keeps existing account saves and imports each player's old coin balance
   into the new server wallet once. Re-run it when a new database function is
   added; the cash top-up popup requires `purchase_cash_topup`.
   Each cash top-up is capped at the lower of remaining cash-container room
   and `level × 5,000,000 kr`. Prices use saved empire level and slider fill:
   levels 1–5 use 5–40 coins, 6–10 use 40–150, 11–15 use 150–300, and 16–20
   use 300–600; the ceiling doubles every five levels after that.
3. Check that the `player_wallets`, `coin_ledger`, `coin_packs`,
   `coin_payment_orders`, and `rewarded_ad_sessions` tables exist.

The public browser key belongs in `public/spill/supabase-config.js`. Never put
the Supabase `service_role` key, Stripe secret key, or webhook secret in public
files or chat.

## Deploy the server functions

1. Create a Supabase **Access Token** in your Supabase account settings.
2. In GitHub, open **Settings → Secrets and variables → Actions → New repository secret**.
   Name it `SUPABASE_ACCESS_TOKEN`, then paste the access token there. Do not send
   the token in chat.
3. Open **Actions → Deploy Supabase functions → Run workflow**. This publishes
   the server functions from `supabase/functions/`.
4. In Supabase **Edge Functions → Secrets**, add:
   - `GAME_URL`: `https://lukas140407.github.io/League-Of-Legends/kartspill.html`
   - `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` (test-mode values first)
   - `GAM_AD_UNIT_PATH` when the Ad Manager rewarded unit is ready
   - `GAM_SSV_PUBLIC_KEY_URL` only if Google gives you a different verifier-key URL
5. In Stripe, create the webhook endpoint
   `https://fejwwhqaijixvnurfxbx.supabase.co/functions/v1/stripe-webhook`
   and subscribe to `checkout.session.completed` and
   `checkout.session.async_payment_succeeded`. Copy its signing secret into
   Supabase Edge Function Secrets.
6. In Ad Manager, create a rewarded-web ad unit with a 10-coin reward and point
   its signed SSV callback to
   `https://fejwwhqaijixvnurfxbx.supabase.co/functions/v1/ad-manager-ssv`.
   Map the callback's signed `custom_data`, `transaction_id`, `signature`, and
   `key_id` values. The server rejects callbacks it cannot verify.

Coin packs are seeded in `coin_packs`, but their `price_nok` values are
intentionally blank until you choose prices. Set each price (whole NOK) in the
Supabase SQL Editor before checkout can start. Keep Stripe in test mode while
testing; only use live keys after Stripe and Apple Pay domain verification are
complete. Apple Pay availability also depends on the player's device/browser.

The Stripe Checkout page displays the payment methods enabled in your Stripe
account. The game records the player's Kort / Stripe Link / Apple Pay choice as
their preference; Stripe may still show another available method if the chosen
one is not supported on that device.

Paid checkout deliberately remains blocked unless the Edge Function secret
`SERVER_ECONOMY_READY` is set to `true`. Do not enable it yet: property/cash and
auction actions still run in the browser, so paid coins could otherwise be
spent against a client-controlled game state.

For sandbox testing only, Stripe `sk_test_` keys can run checkout while
`SERVER_ECONOMY_READY` is false. Google rewarded ads require
`GAM_TEST_MODE=true` for a test-only ad unit while the full economy is still
being migrated. Never use live credentials in this mode.

The legacy coin balance and item/perk entitlements are imported once from the
existing save when this schema is applied. Those old saves were previously
editable by the browser, so the historical values cannot be independently
verified; all later wallet changes use the server ledger.

## Accounts and sign-in

For email confirmation, set **Authentication → URL Configuration → Site URL**
and **Redirect URLs** to the deployed game URL. Apple, Facebook, and Google
also require their OAuth credentials in **Authentication → Sign In / Providers**.
Those provider secrets belong only in Supabase.

## Important boundary

The wallet, coin-pack payment credits, coin spending, daily coin rewards,
cash-top-up coin debits, verified referrals, and rewarded-ad credits are
server-owned and ledgered. Cash top-up writes the balance and debits coins in
one RPC transaction.
Online task coin rewards are temporarily unavailable because task completion is
still calculated in the browser. Property/cash purchases, auctions, NPC
behavior, rent calculation, and ownership also remain client-side. Although
the cash top-up RPC charges coins and updates the saved balance atomically, the
game save used to calculate level and capacity is still client-editable. The
game is therefore not yet a fully shared or cheat-proof economy; don't sell
paid coin packs until the remaining property and cash transactions also move
server-side.
