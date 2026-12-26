# Enable online play

The static game can stay on GitHub Pages. Supabase supplies online accounts,
private cloud saves, and a shared online-player list.

1. Create a Supabase project.
2. Open **SQL Editor** and run `supabase/schema.sql`.
3. In **Project Settings → API**, copy the Project URL and the `anon`/publishable key.
4. Put those two public values in `public/spill/supabase-config.js`.
   Never use the `service_role` key in the browser.
5. In **Authentication → URL Configuration**, add the deployed game URL to
   **Site URL** and **Redirect URLs**. Add the local game URL too if testing locally.
6. Publish the static site again. Players can then create accounts with email
   and password, sign in on another device, and see the online-player directory.
7. To use Apple, Facebook, or Google sign-in, enable each provider under
   **Authentication → Sign In / Providers** and add that provider's OAuth
   credentials in Supabase. Provider secrets belong only in the Supabase
   dashboard, never in `public/spill/`.

## Current multiplayer boundary

This first server connection provides account sign-in, cloud saves, and online
presence. Existing property purchases, coins, auctions, and NPC bidding still
run in the browser. They are not yet authoritative server transactions and
should not be treated as cheat-proof shared competition. To make those features
truly shared, their purchase/bid/reward actions must be moved into authenticated
database functions before enabling cross-player trading or valuable rewards.
