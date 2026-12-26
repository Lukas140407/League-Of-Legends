import { adminClient, errorMessage } from '../_shared/http.ts';

const text = new TextEncoder();

function bytesToHex(bytes: Uint8Array) {
  return [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

function secureEqual(left: string, right: string) {
  if (left.length !== right.length) return false;
  let mismatch = 0;
  for (let i = 0; i < left.length; i++) mismatch |= left.charCodeAt(i) ^ right.charCodeAt(i);
  return mismatch === 0;
}

async function verifyStripeSignature(payload: string, header: string, secret: string) {
  const values = header.split(',').map((part) => part.trim());
  const timestamp = values.find((part) => part.startsWith('t='))?.slice(2);
  const signatures = values.filter((part) => part.startsWith('v1=')).map((part) => part.slice(3));
  if (!timestamp || !signatures.length || Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return false;

  const key = await crypto.subtle.importKey('raw', text.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const signed = await crypto.subtle.sign('HMAC', key, text.encode(`${timestamp}.${payload}`));
  const expected = bytesToHex(new Uint8Array(signed));
  return signatures.some((signature) => secureEqual(signature, expected));
}

Deno.serve(async (request) => {
  if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  const secret = Deno.env.get('STRIPE_WEBHOOK_SECRET');
  const signature = request.headers.get('stripe-signature');
  if (!secret || !signature) return new Response('Webhook is not configured', { status: 503 });

  const payload = await request.text();
  if (!await verifyStripeSignature(payload, signature, secret)) return new Response('Invalid signature', { status: 400 });

  try {
    const event = JSON.parse(payload);
    if (!['checkout.session.completed', 'checkout.session.async_payment_succeeded'].includes(event.type)) {
      return new Response('Ignored', { status: 200 });
    }
    const session = event.data?.object;
    if (!session || session.payment_status !== 'paid') return new Response('Payment is still pending', { status: 200 });
    const orderId = session.metadata?.order_id;
    if (!orderId || !session.id) return new Response('Missing order reference', { status: 400 });

    const admin = adminClient();
    const { data: order, error: orderError } = await admin
      .from('coin_payment_orders')
      .select('id,user_id,pack_id,checkout_session_id,status')
      .eq('id', orderId)
      .maybeSingle();
    if (orderError) throw orderError;
    if (!order || order.checkout_session_id !== session.id || order.user_id !== session.metadata.user_id) {
      return new Response('Payment order metadata mismatch', { status: 400 });
    }

    const { data: pack, error: packError } = await admin
      .from('coin_packs')
      .select('price_nok,enabled')
      .eq('pack_id', order.pack_id)
      .maybeSingle();
    if (packError) throw packError;
    if (!pack?.enabled || !pack.price_nok || session.currency !== 'nok' || session.amount_total !== pack.price_nok * 100) {
      return new Response('Payment amount does not match the coin pack', { status: 400 });
    }

    const { error } = await admin.rpc('complete_coin_purchase', {
      target_order: orderId,
      checkout_id: session.id,
      stripe_event: event.id,
    });
    if (error) throw error;
    return new Response('OK', { status: 200 });
  } catch (error) {
    return new Response(errorMessage(error), { status: 400 });
  }
});
