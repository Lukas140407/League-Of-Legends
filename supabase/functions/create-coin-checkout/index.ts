import { adminClient, authenticatedClient, errorMessage, json, options } from '../_shared/http.ts';

type RequestedMethod = 'card' | 'stripe_link' | 'apple_pay';

Deno.serve(async (request) => {
  const preflight = options(request);
  if (preflight) return preflight;
  if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  try {
    const { client, user } = await authenticatedClient(request);
    const body = await request.json();
    const packId = String(body.pack_id ?? '');
    const method = String(body.method ?? '') as RequestedMethod;
    if (!['card', 'stripe_link', 'apple_pay'].includes(method)) return json({ error: 'Invalid payment option' }, 400);

    const stripeKey = Deno.env.get('STRIPE_SECRET_KEY');
    const gameUrl = Deno.env.get('GAME_URL');
    if (!stripeKey || !gameUrl) return json({ error: 'Payments are not configured yet' }, 503);
    if (Deno.env.get('SERVER_ECONOMY_READY') !== 'true' && !stripeKey.startsWith('sk_test_')) {
      return json({ error: 'Live payments are disabled until all game transactions are server-validated' }, 503);
    }

    const { error: walletError } = await client.rpc('ensure_player_wallet');
    if (walletError) throw walletError;
    const admin = adminClient();
    const { data: pack, error: packError } = await admin
      .from('coin_packs')
      .select('pack_id,coins,price_nok')
      .eq('pack_id', packId)
      .eq('enabled', true)
      .maybeSingle();
    if (packError) throw packError;
    if (!pack || !pack.price_nok) return json({ error: 'This coin pack does not have a price yet' }, 409);

    const { data: order, error: orderError } = await admin
      .from('coin_payment_orders')
      .insert({ user_id: user.id, pack_id: pack.pack_id, status: 'creating' })
      .select('id')
      .single();
    if (orderError) throw orderError;

    const parameters = new URLSearchParams({
      mode: 'payment',
      success_url: `${gameUrl}?coin_purchase=success&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${gameUrl}?coin_purchase=cancelled`,
      client_reference_id: user.id,
      'line_items[0][quantity]': '1',
      'line_items[0][price_data][currency]': 'nok',
      'line_items[0][price_data][unit_amount]': String(pack.price_nok * 100),
      'line_items[0][price_data][product_data][name]': `${pack.coins} Eiendomsbaronen coins`,
      'line_items[0][price_data][product_data][description]': `Coin pack ${pack.pack_id}`,
      'metadata[order_id]': order.id,
      'metadata[user_id]': user.id,
      'metadata[pack_id]': pack.pack_id,
      'metadata[requested_method]': method,
    });
    if (user.email) parameters.set('customer_email', user.email);

    // Let Stripe display the enabled card/wallet methods supported by the
    // account, domain, and device. The client never supplies the amount.
    const stripeResponse = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${stripeKey}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: parameters,
    });
    const session = await stripeResponse.json();
    if (!stripeResponse.ok || !session.url) {
      await admin.from('coin_payment_orders').update({ status: 'failed' }).eq('id', order.id);
      return json({ error: session.error?.message ?? 'Stripe checkout could not be created' }, 502);
    }

    const { error: updateError } = await admin.from('coin_payment_orders')
      .update({ checkout_session_id: session.id, status: 'pending' })
      .eq('id', order.id);
    if (updateError) throw updateError;

    return json({ checkout_url: session.url });
  } catch (error) {
    const message = errorMessage(error);
    console.error('create-coin-checkout failed:', message);
    return json({ error: message }, message === 'Authentication required' ? 401 : 500);
  }
});
