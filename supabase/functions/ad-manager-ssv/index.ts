import { adminClient, errorMessage } from '../_shared/http.ts';

const GOOGLE_KEY_URL = Deno.env.get('GAM_SSV_PUBLIC_KEY_URL')
  ?? 'https://gstatic.com/admob/reward/verifier-keys.json';
const REWARD_COINS = 10;

function decodeBase64Url(value: string) {
  const normal = value.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normal + '='.repeat((4 - normal.length % 4) % 4);
  return Uint8Array.from(atob(padded), (character) => character.charCodeAt(0));
}

function decodePem(value: string) {
  return Uint8Array.from(atob(value.replace(/-----[^-]+-----/g, '').replace(/\s/g, '')), (character) => character.charCodeAt(0));
}

function derEcdsaToRaw(signature: Uint8Array) {
  if (signature.length === 64) return signature;
  if (signature[0] !== 0x30) throw new Error('Invalid ECDSA signature encoding');
  let offset = 2;
  if (signature[1] & 0x80) offset += 1 + (signature[1] & 0x7f);
  if (signature[offset++] !== 0x02) throw new Error('Invalid ECDSA r value');
  const rLength = signature[offset++];
  const r = signature.slice(offset, offset + rLength);
  offset += rLength;
  if (signature[offset++] !== 0x02) throw new Error('Invalid ECDSA s value');
  const sLength = signature[offset++];
  const s = signature.slice(offset, offset + sLength);
  const raw = new Uint8Array(64);
  raw.set(r.slice(Math.max(0, r.length - 32)), 32 - Math.min(32, r.length));
  raw.set(s.slice(Math.max(0, s.length - 32)), 64 - Math.min(32, s.length));
  return raw;
}

async function verifyCallback(url: URL) {
  if (!GOOGLE_KEY_URL) throw new Error('GAM SSV public-key URL is not configured');
  const rawQuery = url.search.slice(1);
  const signatureIndex = rawQuery.lastIndexOf('&signature=');
  const keyIndex = rawQuery.lastIndexOf('&key_id=');
  if (signatureIndex < 0 || keyIndex <= signatureIndex) throw new Error('Missing Google SSV signature');

  const params = url.searchParams;
  const signature = params.get('signature');
  const keyId = params.get('key_id');
  if (!signature || !keyId) throw new Error('Missing Google SSV key ID');

  const keyResponse = await fetch(GOOGLE_KEY_URL, { cache: 'no-store' });
  if (!keyResponse.ok) throw new Error('Could not fetch Google SSV verification keys');
  const keySet = await keyResponse.json();
  const keyInfo = keySet.keys?.find((key: { keyId?: string | number }) => String(key.keyId) === keyId);
  if (!keyInfo?.pem) throw new Error('Unknown Google SSV key ID');

  const publicKey = await crypto.subtle.importKey(
    'spki',
    decodePem(keyInfo.pem),
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['verify'],
  );
  const signedQuery = rawQuery.slice(0, signatureIndex);
  const valid = await crypto.subtle.verify(
    { name: 'ECDSA', hash: 'SHA-256' },
    publicKey,
    derEcdsaToRaw(decodeBase64Url(signature)),
    new TextEncoder().encode(signedQuery),
  );
  if (!valid) throw new Error('Invalid Google SSV signature');
  return params;
}

Deno.serve(async (request) => {
  if (request.method !== 'GET') return new Response('Method not allowed', { status: 405 });
  if (Deno.env.get('SERVER_ECONOMY_READY') !== 'true' && Deno.env.get('GAM_TEST_MODE') !== 'true') {
    return new Response('Rewarded ads are not enabled yet', { status: 503 });
  }
  try {
    const params = await verifyCallback(new URL(request.url));
    const sessionId = params.get('custom_data');
    const transactionId = params.get('transaction_id');
    const reportedReward = params.get('reward_amount');
    if (!sessionId || !transactionId) return new Response('Missing reward session data', { status: 400 });
    if (reportedReward && Number(reportedReward) !== REWARD_COINS) return new Response('Unexpected reward amount', { status: 400 });

    const { error } = await adminClient().rpc('complete_rewarded_ad', {
      target_session: sessionId,
      callback_id: transactionId,
      reward_coins: REWARD_COINS,
    });
    if (error) throw error;
    return new Response('OK', { status: 200 });
  } catch (error) {
    return new Response(errorMessage(error), { status: 400 });
  }
});
