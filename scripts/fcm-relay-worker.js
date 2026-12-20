/**
 * FREE ₹0 CLOUDFLARE WORKER — FCM HTTP v1 PUSH RELAY FOR EDUPANDA ASSIGN
 * ----------------------------------------------------------------------
 * Keeps Firebase Admin SDK service-account private keys 100% OFF Android APKs
 * and OFF GitHub. Deploy once on Cloudflare Workers Free Tier (100,000 req/day).
 *
 * Required Cloudflare Worker Secrets (wrangler secret put ...):
 *   - FIREBASE_SERVICE_ACCOUNT_JSON  (full JSON downloaded from Firebase Console > Service Accounts)
 *   - RELAY_SHARED_SECRET            (any random string you also paste if using auth header)
 */

function b64url(input) {
  const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : new Uint8Array(input);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function importPrivateKey(pem) {
  const clean = pem.replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s+/g, '');
  const raw = Uint8Array.from(atob(clean), (c) => c.charCodeAt(0));
  return crypto.subtle.importKey(
    'pkcs8',
    raw,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign'],
  );
}

async function getAccessToken(sa) {
  const now = Math.floor(Date.now() / 1000);
  const header = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = b64url(
    JSON.stringify({
      iss: sa.client_email,
      scope: 'https://www.googleapis.com/auth/firebase.messaging',
      aud: 'https://oauth2.googleapis.com/token',
      iat: now,
      exp: now + 3600,
    }),
  );
  const unsigned = `${header}.${claim}`;
  const key = await importPrivateKey(sa.private_key);
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(unsigned));
  const jwt = `${unsigned}.${b64url(sig)}`;

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: `grant_type=urn:ietf:params:oauth:grant-type:jwt-bearer&assertion=${encodeURIComponent(jwt)}`,
  });
  if (!res.ok) throw new Error(`OAuth token failed (${res.status})`);
  const json = await res.json();
  return json.access_token;
}

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    if (request.method !== 'POST') return new Response('Method not allowed', { status: 405, headers: CORS });

    try {
      const body = await request.json();
      const { title, message, imageUrl, category, deepLink, tokens, topic } = body || {};
      if (!title || !message) {
        return Response.json({ error: 'title and message required' }, { status: 400, headers: CORS });
      }

      const sa = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON);
      const accessToken = await getAccessToken(sa);
      const endpoint = `https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`;

      const targets =
        Array.isArray(tokens) && tokens.length > 0
          ? tokens.map((t) => ({ token: t }))
          : [{ topic: topic || 'all_users' }];

      const results = [];
      for (const target of targets) {
        const payload = {
          message: {
            ...target,
            notification: {
              title: String(title),
              body: String(message),
              ...(imageUrl ? { image: String(imageUrl) } : {}),
            },
            data: {
              category: String(category || 'IMPORTANT'),
              deepLink: String(deepLink || 'home'),
            },
            android: {
              priority: 'HIGH',
              notification: {
                channel_id: 'edupanda_alerts',
                click_action: 'FLUTTER_NOTIFICATION_CLICK',
              },
            },
          },
        };
        const r = await fetch(endpoint, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(payload),
        });
        results.push({ ok: r.ok, status: r.status });
      }

      const sent = results.filter((x) => x.ok).length;
      return Response.json({ ok: sent > 0, sent, total: results.length }, { headers: CORS });
    } catch (err) {
      return Response.json({ error: String(err?.message || err) }, { status: 500, headers: CORS });
    }
  },
};
