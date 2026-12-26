import { adminClient, authenticatedClient, errorMessage, json, options } from '../_shared/http.ts';

const REWARD_COINS = 10;

Deno.serve(async (request) => {
  const preflight = options(request);
  if (preflight) return preflight;
  if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  try {
    const { client, user } = await authenticatedClient(request);
    const adUnitPath = Deno.env.get('GAM_AD_UNIT_PATH');
    if (!adUnitPath) return json({ error: 'Rewarded video ads are not configured yet' }, 503);
    const { error: walletError } = await client.rpc('ensure_player_wallet');
    if (walletError) throw walletError;

    const { data: session, error } = await adminClient()
      .from('rewarded_ad_sessions')
      .insert({ user_id: user.id })
      .select('id,expires_at')
      .single();
    if (error) throw error;

    return json({
      ad_session_id: session.id,
      custom_data: session.id,
      ad_unit_path: adUnitPath,
      reward_coins: REWARD_COINS,
      expires_at: session.expires_at,
    });
  } catch (error) {
    return json({ error: errorMessage(error) }, 400);
  }
});
